# Decentralized Personal Data Vault and Monetization Marketplace

A blockchain-based platform that empowers users with sovereign control and monetization rights over their personal data. Built on the Stacks blockchain, this project enables Data Owners to securely store, manage, and monetize their personal data through a decentralized marketplace while maintaining complete ownership and control.

## Description

The Decentralized Personal Data Vault and Monetization Marketplace solves the problem of centralized data silos by providing users with:

- Personal encrypted data vaults linked to their Stacks Identity (DID)
- Granular access control through Clarity smart contracts
- A transparent marketplace for licensing data access
- Secure, user-owned, encrypted off-chain storage via Gaia
- Automated payment distribution to Data Owners

Data Consumers can purchase secure, anonymized, or aggregated access to datasets under terms defined by Data Owners, ensuring transparent and provable consent.

## Key Features

- **Sovereign Data Ownership**: Personal encrypted data vaults linked exclusively to Stacks Identity
- **NFT-Based Vault Ownership**: Data vaults represented as non-fungible tokens (SIP-009)
- **Granular Access Control**: Token-gated or fee-based access permissions enforced by Clarity contracts
- **Decentralized Marketplace**: Trustless P2P exchange of data access rights
- **Secure Off-Chain Storage**: Encrypted data storage on Gaia with on-chain access control
- **Automated Payments**: Smart contract-based payment settlement in STX or SIP-010 tokens
- **Data Revocation**: Data Owners can revoke access at any time
- **Bitcoin Security**: All state changes secured by Stacks blockchain anchoring to Bitcoin
- **Compliance-Ready**: Built-in support for data deletion (right to be forgotten)

## Technology Stack

### Blockchain Layer
- **Stacks 2.5**: Blockchain secured by Bitcoin via Proof-of-Transfer (PoX)
- **Clarity v2.1**: Decidable and interpreted smart contract language
- **Bitcoin**: Final settlement and security layer

### Storage Layer
- **Gaia**: Decentralized, user-owned storage for encrypted personal data files

### Development Tools
- **Clarinet SDK v3.0.2**: Smart contract development and testing framework
- **Vitest v3.1.3**: Unit testing framework with Clarinet integration
- **TypeScript**: Type-safe development with ESNext target
- **Stacks.js v7.0.6**: Transaction building and blockchain interaction

### Standards
- **SIP-009**: Non-Fungible Token standard for data vault NFTs
- **SIP-010**: Fungible Token standard for payment and access tokens
- **SIP-018**: Signed Structured Data for off-chain message signing

## Project Structure

```
Decentralized-Personal-Data-Vault-and-Monetization-Marketplace/
├── contracts/              # Clarity smart contracts
├── tests/                  # Vitest unit tests for smart contracts
├── settings/               # Network configuration files
│   ├── Devnet.toml        # Local development network settings
│   ├── Testnet.toml       # Testnet deployment configuration
│   └── Mainnet.toml       # Mainnet deployment configuration
├── docs/                   # Project documentation
├── Clarinet.toml          # Clarinet project configuration
├── package.json           # Node.js dependencies and scripts
├── tsconfig.json          # TypeScript configuration
└── vitest.config.js       # Vitest test configuration
```

## Smart Contract Architecture

The platform consists of four core smart contracts (to be implemented):

### 1. data-vault-registry
Manages registration and ownership of personal data vaults on-chain. Serves as the single source of truth for vault NFT ownership linked to Stacks Principals.

### 2. data-asset-token
Represents specific monetizable data assets or data license periods using SIP-010 (Fungible Token) or SIP-009 (NFT) standards.

### 3. data-marketplace
Facilitates trustless P2P exchange of STX or SIP-010 tokens for data-asset-tokens. Manages listings, price discovery, and atomic payment settlement.

### 4. data-access-control
Enforces authorization by verifying token ownership before releasing encrypted Gaia URIs and decryption hints to Data Consumers.

## Prerequisites

Before setting up the project, ensure you have the following installed:

- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher
- **Clarinet**: v2.0.0 or higher ([Installation Guide](https://docs.hiro.so/clarinet/installation))
- **Git**: For cloning the repository

## Installation

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/Decentralized-Personal-Data-Vault-and-Monetization-Marketplace.git
cd Decentralized-Personal-Data-Vault-and-Monetization-Marketplace
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Verify Clarinet Installation

```bash
clarinet --version
```

## Configuration

### Network Settings

The project includes configuration files for three networks:

#### Devnet (Local Development)
- Configuration: `settings/Devnet.toml`
- Pre-configured with test accounts and balances
- Includes 9 wallet accounts and 1 faucet account
- Default deployment fee rate: 10

#### Testnet
- Configuration: `settings/Testnet.toml`
- Stacks Node RPC: `https://api.testnet.hiro.so`
- **Action Required**: Add your testnet mnemonic to `settings/Testnet.toml`

```toml
[accounts.deployer]
mnemonic = "<YOUR PRIVATE TESTNET MNEMONIC HERE>"
```

#### Mainnet
- Configuration: `settings/Mainnet.toml`
- Stacks Node RPC: `https://api.hiro.so`
- **Action Required**: Add your mainnet mnemonic to `settings/Mainnet.toml`

```toml
[accounts.deployer]
mnemonic = "<YOUR PRIVATE MAINNET MNEMONIC HERE>"
```

**Security Note**: The `settings/Testnet.toml` and `settings/Mainnet.toml` files are gitignored to protect your private mnemonics.

### Clarinet Configuration

The main project configuration is in `Clarinet.toml`. To add smart contracts, uncomment and modify the contract sections:

```toml
[contracts.your-contract-name]
path = "contracts/your-contract.clar"
epoch = "latest"
```

## Usage

### Running Tests

Execute all unit tests:

```bash
npm test
```

Run tests with coverage and cost reports:

```bash
npm run test:report
```

Watch mode (automatically re-run tests on file changes):

```bash
npm run test:watch
```

### Checking Smart Contracts

Verify contract syntax and run static analysis:

```bash
clarinet check
```

### Starting Local Devnet

Launch a local Stacks blockchain for development:

```bash
clarinet devnet start
```

This will start:
- Bitcoin node (regtest mode)
- Stacks node
- Stacks API
- Stacks Explorer (optional)

### Deploying Contracts

#### Deploy to Devnet

```bash
clarinet deployments apply -p settings/Devnet.toml
```

#### Deploy to Testnet

```bash
clarinet deployments apply -p settings/Testnet.toml
```

#### Deploy to Mainnet

```bash
clarinet deployments apply -p settings/Mainnet.toml
```

### Interactive Console

Open the Clarinet console for interactive contract testing:

```bash
clarinet console
```

## Smart Contracts

### Contract Development

Smart contracts are written in Clarity and stored in the `contracts/` directory. Each contract should:

- Follow SIP standards where applicable (SIP-009 for NFTs, SIP-010 for fungible tokens)
- Include comprehensive error handling
- Implement access control and authorization checks
- Be thoroughly tested with unit tests in the `tests/` directory

### Testing Smart Contracts

Tests are written in TypeScript using Vitest with the Clarinet SDK. The test environment provides:

- Simnet for fast, local contract execution
- Custom Clarity matchers (e.g., `expect(...).toBeUint()`)
- Automatic cost and coverage reporting
- Pre-configured test accounts from Devnet.toml

Example test structure:

```typescript
import { describe, expect, it } from "vitest";

describe("contract-name", () => {
  it("should perform expected behavior", () => {
    // Test implementation
  });
});
```

## User Roles

### Data Owner (DO)
- Register and own data-vault-nft
- Upload and encrypt data to personal Gaia hub
- Create data listings in the marketplace
- Define asset pricing
- Revoke access and delete data files

### Data Consumer (DC)
- Browse marketplace listings
- Purchase data-asset-tokens
- Retrieve encrypted Gaia URIs via access control
- Decrypt and utilize data off-chain

### Platform Operator (Optional)
- Manage platform fees (via governance)
- Maintain front-end UI
- Define data quality standards

## Workflow

1. **Registration**: Data Owner connects Stacks Wallet and claims a data-vault-nft
2. **Data Upload**: DO encrypts personal data and uploads to Gaia hub
3. **Asset Listing**: DO mints data-asset-token and creates marketplace listing
4. **Purchase**: Data Consumer buys asset, transferring STX and receiving token
5. **Data Retrieval**: DC calls access control contract to get encrypted Gaia URI
6. **Off-Chain Access**: DC retrieves and decrypts data from Gaia

## Security Considerations

- **Data Protection**: All personal data is encrypted and stored off-chain on user-owned Gaia hubs
- **Consent Management**: Access controlled by token ownership enforced by Clarity contracts
- **Clarity Decidability**: Deterministic execution ensures predictable access control and payment flows
- **Revocation**: Data Owners can invalidate access or delete files from Gaia
- **Bitcoin Security**: Critical state changes anchored to Bitcoin network
- **No Reentrancy**: Clarity's design prevents reentrancy attacks

## Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Write tests for new functionality
4. Ensure all tests pass (`npm test`)
5. Run contract checks (`clarinet check`)
6. Commit your changes (`git commit -m 'Add your feature'`)
7. Push to the branch (`git push origin feature/your-feature`)
8. Open a Pull Request

## License

ISC

## Additional Resources

- [Stacks Documentation](https://docs.stacks.co/)
- [Clarity Language Reference](https://docs.stacks.co/clarity/)
- [Clarinet Documentation](https://docs.hiro.so/clarinet/)
- [Gaia Storage Documentation](https://docs.stacks.co/build-apps/references/gaia)
- [SIP-009 NFT Standard](https://github.com/stacksgov/sips/blob/main/sips/sip-009/sip-009-nft-standard.md)
- [SIP-010 Fungible Token Standard](https://github.com/stacksgov/sips/blob/main/sips/sip-010/sip-010-fungible-token-standard.md)

## Future Enhancements

- **DAO Governance**: Implement SIP-013 for decentralized platform governance
- **Federated Learning**: Support privacy-preserving machine learning on encrypted datasets
- **Subscription Models**: Recurring payment contracts with automatic access revocation
- **Enhanced Privacy**: Zero-knowledge proofs for data verification without exposure
- **Cross-Chain Integration**: Bridge to other blockchain networks for broader data marketplace access

