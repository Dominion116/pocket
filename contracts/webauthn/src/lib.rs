#![no_std]
//! Checks that a passkey approved a transaction. Both account contracts share this code.
use soroban_sdk::{contracttype, crypto::Hash, Bytes, BytesN, Env};

#[cfg(feature = "testutils")]
pub mod testutils;

/// What the browser returns when a person approves with a passkey.
#[contracttype]
#[derive(Clone)]
pub struct PasskeySignature {
    pub authenticator_data: Bytes,
    pub client_data_json: Bytes,
    /// The raw `r || s` signature. The network only accepts the lower of the two valid `s` values.
    pub signature: BytesN<64>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Problem {
    /// The authenticator data is too short to be real.
    BadAuthenticatorData,
    /// The person was not present, or the device did not check their face, finger or PIN.
    NotVerified,
    /// The passkey approved something other than this transaction.
    WrongChallenge,
}

/// Browsers must write these fields first and in this order, so there is no need to parse JSON.
/// See "Limited Verification Algorithm" in the WebAuthn specification.
const PREFIX: &[u8; 36] = br#"{"type":"webauthn.get","challenge":""#;
const CHALLENGE_LEN: usize = 43; // 32 bytes in base64url without padding
const FLAGS_AT: u32 = 32; // The flags follow the 32-byte hash of the website address.
const MIN_AUTHENTICATOR_DATA: u32 = 37;
const PRESENT_AND_VERIFIED: u8 = 0b0000_0101;

/// Returns `Ok` if the passkey with this public key approved this payload.
/// A signature that does not match stops the whole call instead of returning a problem.
pub fn verify(env: &Env, public_key: &BytesN<65>, payload: &Hash<32>, approval: &PasskeySignature) -> Result<(), Problem> {
    let data = &approval.authenticator_data;
    if data.len() < MIN_AUTHENTICATOR_DATA {
        return Err(Problem::BadAuthenticatorData);
    }
    if data.get_unchecked(FLAGS_AT) & PRESENT_AND_VERIFIED != PRESENT_AND_VERIFIED {
        return Err(Problem::NotVerified);
    }

    let mut expected = Bytes::from_slice(env, PREFIX);
    expected.extend_from_slice(&base64url(&payload.to_array()));
    expected.push_back(b'"');
    let client = &approval.client_data_json;
    if client.len() < expected.len() || client.slice(0..expected.len()) != expected {
        return Err(Problem::WrongChallenge);
    }

    let mut message = data.clone();
    message.append(&env.crypto().sha256(client).into());
    let digest = env.crypto().sha256(&message);
    env.crypto().secp256r1_verify(public_key, &digest, &approval.signature);
    Ok(())
}

fn base64url(input: &[u8; 32]) -> [u8; CHALLENGE_LEN] {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut out = [0u8; CHALLENGE_LEN];
    let (mut bits, mut held, mut at) = (0u32, 0u32, 0usize);
    for byte in input {
        bits = (bits << 8) | *byte as u32;
        held += 8;
        while held >= 6 {
            held -= 6;
            out[at] = ALPHABET[((bits >> held) & 63) as usize];
            at += 1;
        }
    }
    out[at] = ALPHABET[((bits << (6 - held)) & 63) as usize];
    out
}

#[cfg(test)]
mod test {
    #[test]
    fn encodes_the_challenge_like_a_browser() {
        let input: [u8; 32] = core::array::from_fn(|i| (i * 8 + 3) as u8);
        assert_eq!(&super::base64url(&input), b"AwsTGyMrMztDS1NbY2tze4OLk5ujq7O7w8vT2-Pr8_s");
    }
}
