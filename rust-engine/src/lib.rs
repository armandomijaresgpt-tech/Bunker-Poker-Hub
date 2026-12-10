use rand::seq::SliceRandom;
use rand::rngs::OsRng;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum Suit {
    Spades,
    Hearts,
    Diamonds,
    Clubs,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum PokerVariant {
    TexasHoldem,
    Omaha,
    ShortDeck,
    Pineapple,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Card {
    pub rank: u8, // 2..=14 (14 = Ace)
    pub suit: Suit,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PotContribution {
    pub seat_id: String,
    pub total_bet: u64,
    pub folded: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PotSlice {
    pub label: String,
    pub amount: u64,
    pub eligible_seat_ids: Vec<String>,
}

/// Cryptographically secure deck shuffle using OS entropy (OsRng)
/// paired with a verifiable SHA-256 commitment hash before dealing.
pub fn create_verifiable_deck(variant: PokerVariant, client_entropy: &str) -> (Vec<Card>, String) {
    let min_rank = match variant {
        PokerVariant::ShortDeck => 6,
        _ => 2,
    };

    let suits = [Suit::Spades, Suit::Hearts, Suit::Diamonds, Suit::Clubs];
    let mut deck = Vec::with_capacity(52);
    for suit in suits {
        for rank in min_rank..=14 {
            deck.push(Card { rank, suit });
        }
    }

    let mut rng = OsRng;
    deck.shuffle(&mut rng);

    let mut hasher = Sha256::new();
    hasher.update(client_entropy.as_bytes());
    for card in &deck {
        hasher.update(&[card.rank, card.suit as u8]);
    }
    let commitment = format!("{:x}", hasher.finalize());

    (deck, commitment)
}

/// Exact server-authoritative Main Pot & Side Pot slicer.
pub fn compute_pot_slices(contributions: &[PotContribution]) -> Vec<PotSlice> {
    let mut levels: Vec<u64> = contributions
        .iter()
        .filter(|c| !c.folded && c.total_bet > 0)
        .map(|c| c.total_bet)
        .collect();

    levels.sort_unstable();
    levels.dedup();

    if levels.is_empty() {
        let total: u64 = contributions.iter().map(|c| c.total_bet).sum();
        if total == 0 {
            return vec![];
        }
        let eligible: Vec<String> = contributions
            .iter()
            .filter(|c| !c.folded)
            .map(|c| c.seat_id.clone())
            .collect();
        return vec![PotSlice {
            label: "Bote Principal".to_string(),
            amount: total,
            eligible_seat_ids: eligible,
        }];
    }

    let mut slices = Vec::new();
    let mut prev_cap = 0u64;

    for (idx, &cap) in levels.iter().enumerate() {
        let mut slice_amount = 0u64;
        for c in contributions {
            if c.total_bet > prev_cap {
                slice_amount += c.total_bet.min(cap) - prev_cap;
            }
        }
        if slice_amount > 0 {
            let eligible: Vec<String> = contributions
                .iter()
                .filter(|c| !c.folded && c.total_bet >= cap)
                .map(|c| c.seat_id.clone())
                .collect();

            slices.push(PotSlice {
                label: if idx == 0 {
                    "Bote Principal".to_string()
                } else {
                    format!("Bote Secundario {idx}")
                },
                amount: slice_amount,
                eligible_seat_ids: eligible,
            });
        }
        prev_cap = cap;
    }

    slices
}

/// Evaluates the category score of a 5-card hand respecting Short Deck 6+ rankings.
pub fn evaluate_five_card_category(cards: &[Card; 5], is_short_deck: bool) -> u8 {
    let mut ranks: Vec<u8> = cards.iter().map(|c| c.rank).collect();
    ranks.sort_unstable_by(|a, b| b.cmp(a));

    let is_flush = cards.iter().all(|c| c.suit == cards[0].suit);

    let mut unique = ranks.clone();
    unique.dedup();
    let is_regular_straight = unique.len() == 5 && unique[0] - unique[4] == 4;
    let is_wheel = unique == vec![14, 5, 4, 3, 2] || (is_short_deck && unique == vec![14, 9, 8, 7, 6]);
    let is_straight = is_regular_straight || is_wheel;

    if is_flush && is_straight {
        return if !is_wheel && unique[0] == 14 { 9 } else { 8 };
    }

    let mut counts: HashMap<u8, u8> = HashMap::new();
    for r in ranks {
        *counts.entry(r).or_insert(0) += 1;
    }
    let mut freq: Vec<u8> = counts.values().copied().collect();
    freq.sort_unstable_by(|a, b| b.cmp(a));

    if freq[0] == 4 {
        return 7;
    }
    if is_short_deck && is_flush {
        return 6; // Flush beats Full House in Short Deck 6+
    }
    if freq[0] == 3 && freq.get(1) == Some(&2) {
        return if is_short_deck { 5 } else { 6 };
    }
    if is_flush {
        return 5;
    }
    if is_straight {
        return 4;
    }
    if freq[0] == 3 {
        return 3;
    }
    if freq[0] == 2 && freq.get(1) == Some(&2) {
        return 2;
    }
    if freq[0] == 2 {
        return 1;
    }
    0
}
