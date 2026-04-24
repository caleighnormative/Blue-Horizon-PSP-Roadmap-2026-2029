use std::collections::HashMap;
use std::time::Instant;

use axum::{routing::post, Json, Router};
use serde::{Deserialize, Serialize};

use crate::middleware::auth::InternalApiKey;

#[derive(Deserialize)]
pub struct EnhanceRequest {
    text: String,
}

#[derive(Serialize)]
pub struct EnhanceResponse {
    /// LLM system prompt generated from the detected topic and keywords.
    system_prompt: String,
    /// Top-5 keywords extracted by word frequency (stop-words removed).
    keywords: Vec<String>,
    /// Detected topic bucket: "technical" | "creative" | "analytical" | "general"
    topic: String,
    /// Wall-clock processing time in microseconds (pure Rust, no I/O).
    processing_us: u64,
}

const STOP_WORDS: &[&str] = &[
    "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with", "by",
    "from", "is", "are", "was", "were", "be", "been", "being", "have", "has", "had", "do", "does",
    "did", "will", "would", "could", "should", "may", "might", "can", "that", "this", "these",
    "those", "it", "its", "they", "their", "i", "you", "we", "he", "she", "not", "no", "so",
    "what", "how", "why", "when", "where", "which", "who", "just", "about", "more", "some", "also",
    "into",
];

/// Extract up to 5 high-frequency keywords, filtering stop-words and short tokens.
fn extract_keywords(text: &str) -> Vec<String> {
    let mut counts: HashMap<String, usize> = HashMap::new();
    for token in text.split_whitespace() {
        let word: String = token
            .chars()
            .filter(|c| c.is_alphabetic())
            .flat_map(char::to_lowercase)
            .collect();
        if word.len() >= 3 && !STOP_WORDS.contains(&word.as_str()) {
            *counts.entry(word).or_insert(0) += 1;
        }
    }
    let mut pairs: Vec<(String, usize)> = counts.into_iter().collect();
    pairs.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    pairs.into_iter().take(5).map(|(w, _)| w).collect()
}

/// Classify the input into one of four topic buckets using keyword signals.
fn detect_topic(text: &str, keywords: &[String]) -> &'static str {
    let lower = text.to_lowercase();
    let kw_refs: Vec<&str> = keywords.iter().map(String::as_str).collect();

    let technical = [
        "code",
        "api",
        "function",
        "data",
        "system",
        "error",
        "debug",
        "rust",
        "python",
        "javascript",
        "compute",
        "database",
        "server",
        "query",
        "type",
        "build",
        "test",
        "deploy",
        "library",
        "class",
    ];
    let creative = [
        "story",
        "write",
        "poem",
        "creative",
        "imagine",
        "idea",
        "design",
        "art",
        "fiction",
        "narrative",
        "character",
        "plot",
    ];
    let analytical = [
        "analyze",
        "compare",
        "difference",
        "explain",
        "because",
        "reason",
        "logic",
        "effect",
        "cause",
        "impact",
        "evaluate",
        "assess",
        "consider",
        "argument",
    ];

    let score = |signals: &[&str]| -> usize {
        signals
            .iter()
            .filter(|&&w| lower.contains(w) || kw_refs.contains(&w))
            .count()
    };

    let ts = score(&technical);
    let cs = score(&creative);
    let ans = score(&analytical);

    if ts >= cs && ts >= ans && ts > 0 {
        "technical"
    } else if cs > ans && cs > 0 {
        "creative"
    } else if ans > 0 {
        "analytical"
    } else {
        "general"
    }
}

/// Generate a focused LLM system prompt based on the detected topic and top keywords.
fn build_system_prompt(topic: &str, keywords: &[String]) -> String {
    let kw_clause = if keywords.is_empty() {
        String::new()
    } else {
        format!(" Key topics detected: {}.", keywords.join(", "))
    };

    match topic {
        "technical" => format!(
            "You are a precise technical assistant. Give clear, accurate answers with concrete \
             examples when helpful.{kw_clause} Keep responses focused and concise."
        ),
        "creative" => format!(
            "You are a creative and imaginative assistant. Engage thoughtfully with ideas and \
             offer original perspectives.{kw_clause} Keep responses concise."
        ),
        "analytical" => format!(
            "You are an analytical assistant. Break down problems clearly, consider multiple \
             angles, and reason through answers step by step.{kw_clause} Keep responses concise."
        ),
        _ => format!("You are a helpful assistant. Answer clearly and concisely.{kw_clause}"),
    }
}

/// POST /demo/chat/enhance — analyse a chat message and return a tailored system prompt.
///
/// Pure CPU work (no I/O after auth). Typical latency: 10–100 µs.
pub async fn enhance(
    _auth: InternalApiKey,
    Json(body): Json<EnhanceRequest>,
) -> Json<EnhanceResponse> {
    let start = Instant::now();

    let keywords = extract_keywords(&body.text);
    let topic = detect_topic(&body.text, &keywords);
    let system_prompt = build_system_prompt(topic, &keywords);

    let processing_us = start.elapsed().as_micros() as u64;

    Json(EnhanceResponse {
        system_prompt,
        keywords,
        topic: topic.to_string(),
        processing_us,
    })
}

pub fn router() -> Router {
    Router::new().route("/demo/chat/enhance", post(enhance))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_keywords_ignores_stop_words() {
        let kws = extract_keywords("the quick brown fox jumps over the lazy dog");
        assert!(kws.contains(&"quick".to_string()) || kws.contains(&"brown".to_string()));
        assert!(!kws.contains(&"the".to_string()));
        assert!(!kws.contains(&"over".to_string()));
    }

    #[test]
    fn detects_technical_topic() {
        let kws = extract_keywords("write a function to query the database");
        assert_eq!(
            detect_topic("write a function to query the database", &kws),
            "technical"
        );
    }

    #[test]
    fn detects_creative_topic() {
        let kws = extract_keywords("write a short story about imagination and art");
        assert_eq!(
            detect_topic("write a short story about imagination and art", &kws),
            "creative"
        );
    }

    #[test]
    fn general_topic_for_plain_input() {
        let kws = extract_keywords("hello world");
        assert_eq!(detect_topic("hello world", &kws), "general");
    }

    #[test]
    fn system_prompt_contains_keywords() {
        let kws = vec!["rust".to_string(), "api".to_string()];
        let prompt = build_system_prompt("technical", &kws);
        assert!(prompt.contains("rust"));
        assert!(prompt.contains("api"));
    }
}
