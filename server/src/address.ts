import { Address } from '@stellar/stellar-sdk';

/** Turns a Stellar address into a value that a contract can read. */
export const address = (id: string) => new Address(id).toScVal();
