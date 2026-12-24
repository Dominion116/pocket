#![no_std]
//! A Stellar account that is controlled by one passkey.
//!
//! This is a trial of the signature check that `pocket_account` will use. It has no spending
//! limits, no parent key and no recovery, so it must not hold anything of value.
use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractimpl, contracttype,
    crypto::Hash,
    Bytes, BytesN, Env, Vec,
};

/// What the browser returns when a person approves with a passkey.
#[contracttype]
#[derive(Clone)]
pub struct PasskeySignature {
    pub authenticator_data: Bytes,
    pub client_data_json: Bytes,
    /// The raw `r || s` signature. The network only accepts the lower of the two valid `s` values.
    pub signature: BytesN<64>,
}

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// The authenticator data is too short to be real.
    BadAuthenticatorData = 1,
    /// The person was not present, or the device did not check their face, finger or PIN.
    NotVerified = 2,
    /// The passkey approved something other than this transaction.
    WrongChallenge = 3,
}

#[contracttype]
enum Key {
    Signer,
}

/// Browsers must write these fields first and in this order, so the contract does not need to parse JSON.
/// See "Limited Verification Algorithm" in the WebAuthn specification.
const PREFIX: &[u8; 36] = br#"{"type":"webauthn.get","challenge":""#;
const CHALLENGE_LEN: usize = 43; // 32 bytes in base64url without padding
const FLAGS_AT: u32 = 32; // The flags follow the 32-byte hash of the website address.
const MIN_AUTHENTICATOR_DATA: u32 = 37;
const PRESENT_AND_VERIFIED: u8 = 0b0000_0101;

#[contract]
pub struct PasskeyAccount;

#[contractimpl]
impl PasskeyAccount {
    /// `signer` is the public key in its 65-byte uncompressed form.
    pub fn __constructor(env: Env, signer: BytesN<65>) {
        env.storage().instance().set(&Key::Signer, &signer);
    }

    pub fn signer(env: Env) -> BytesN<65> {
        env.storage().instance().get(&Key::Signer).unwrap()
    }
}

#[contractimpl(contracttrait)]
impl CustomAccountInterface for PasskeyAccount {
    type Signature = PasskeySignature;
    type Error = Error;

    fn __check_auth(
        env: Env,
        signature_payload: Hash<32>,
        signature: PasskeySignature,
        _auth_contexts: Vec<Context>,
    ) -> Result<(), Error> {
        let data = &signature.authenticator_data;
        if data.len() < MIN_AUTHENTICATOR_DATA {
            return Err(Error::BadAuthenticatorData);
        }
        if data.get_unchecked(FLAGS_AT) & PRESENT_AND_VERIFIED != PRESENT_AND_VERIFIED {
            return Err(Error::NotVerified);
        }

        let mut expected = Bytes::from_slice(&env, PREFIX);
        expected.extend_from_slice(&base64url(&signature_payload.to_array()));
        expected.push_back(b'"');
        let client = &signature.client_data_json;
        if client.len() < expected.len() || client.slice(0..expected.len()) != expected {
            return Err(Error::WrongChallenge);
        }

        let mut message = data.clone();
        message.append(&env.crypto().sha256(client).into());
        let digest = env.crypto().sha256(&message);
        // This stops the whole call if the signature is wrong.
        env.crypto().secp256r1_verify(&Self::signer(env.clone()), &digest, &signature.signature);
        Ok(())
    }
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
mod test;
