extern crate std;
use crate::{base64url, PasskeySignature};
use p256::ecdsa::{signature::Signer, Signature, SigningKey};
use soroban_sdk::{Bytes, BytesN, Env};
use std::{format, string::String, vec::Vec};

/// A pretend passkey that signs in the same way as a real device.
pub struct Passkey(SigningKey);

impl Passkey {
    pub fn new(seed: u8) -> Self {
        Self(SigningKey::from_slice(&[seed; 32]).unwrap())
    }

    pub fn public_key(&self, env: &Env) -> BytesN<65> {
        let bytes: [u8; 65] = self.0.verifying_key().to_encoded_point(false).as_bytes().try_into().unwrap();
        BytesN::from_array(env, &bytes)
    }

    pub fn sign(&self, env: &Env, payload: &[u8; 32]) -> PasskeySignature {
        self.sign_as(env, payload, "webauthn.get", 0x1d)
    }

    pub fn sign_as(&self, env: &Env, payload: &[u8; 32], kind: &str, flags: u8) -> PasskeySignature {
        let challenge = String::from_utf8(base64url(payload).to_vec()).unwrap();
        let json = format!(r#"{{"type":"{kind}","challenge":"{challenge}","origin":"https://pocket-c9a.pages.dev","crossOrigin":false}}"#);
        let mut data: Vec<u8> = std::vec![9; 32];
        data.push(flags);
        data.extend([0, 0, 0, 1]);
        let mut message = data.clone();
        message.extend(env.crypto().sha256(&Bytes::from_slice(env, json.as_bytes())).to_array());
        let signature: Signature = self.0.sign(&message);
        let signature = signature.normalize_s().unwrap_or(signature);
        PasskeySignature {
            authenticator_data: Bytes::from_slice(env, &data),
            client_data_json: Bytes::from_slice(env, json.as_bytes()),
            signature: BytesN::from_array(env, &signature.to_bytes().into()),
        }
    }
}
