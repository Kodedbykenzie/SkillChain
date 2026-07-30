# SkillChain

**Developing a Blockchain-Based Skill Monetization and Escrow Payment Platform for University Students in Rwanda**

SkillChain is an Ethereum smart-contract prototype that allows clients to create paid tasks while locking ETH in escrow. Registered students can accept and submit work. The client can approve the work and release payment, cancel an unaccepted task, request a refund when an accepted task expires without submission, or raise a dispute.

## Rubric-aligned features

- Solidity smart contract with clear comments and NatSpec documentation
- Student registration and profile records
- Task creation with ETH escrow
- Task acceptance and work submission
- Automatic payment release after client approval
- Open-task cancellation and client refund
- Deadline-based refund for unsubmitted accepted tasks
- Dispute creation and administrator resolution
- Events, modifiers, custom errors, checks-effects-interactions, and `ReentrancyGuard`
- Automated positive and negative test cases
- Local deployment and end-to-end demonstration
- Sepolia deployment, interaction, and Etherscan verification instructions

## Prerequisites

- Node.js 22.13.0 or later
- npm
- Visual Studio Code
- MetaMask
- Two disposable Sepolia test accounts:
  - Account 1: client and contract administrator
  - Account 2: student
- A Sepolia RPC URL from a provider such as Alchemy or Infura
- Sepolia test ETH for both accounts
- An Etherscan API key for source-code verification

> Use test-only wallets. Never use a wallet that contains real funds, and never share a private key or seed phrase.

## 1. Install the project

Open a terminal in the project folder and run:

```bash
npm install
```

## 2. Compile the smart contract

```bash
npm run build
```

Expected result: Hardhat compiles `SkillChain.sol` without errors.

## 3. Run all automated tests

```bash
npm test
```

The tests cover registration, escrow, access control, payment release, cancellation, deadline refunds, disputes, invalid task IDs, and direct-payment rejection.

Save a screenshot of the complete passing test output.

## 4. Run the local end-to-end demonstration

```bash
npm run demo
```

This script performs the following actions on a temporary local Hardhat network:

1. Deploys SkillChain.
2. Registers a student.
3. Creates a task with 0.01 ETH in escrow.
4. Allows the student to accept the task.
5. Submits a work reference.
6. Approves the work.
7. Releases payment to the student.
8. Prints the completed task status and student earnings.

## 5. Test the Ignition deployment locally

```bash
npm run deploy:local
```

This validates the official deployment module before using Sepolia.

## 6. Prepare two Sepolia accounts

In MetaMask:

1. Enable test networks and select **Sepolia**.
2. Create or use two test-only accounts.
3. Obtain Sepolia ETH from a maintained Sepolia faucet.
4. Send a small amount of Sepolia ETH to the second account so it can pay gas for registration, acceptance, and submission.

A practical starting balance is approximately 0.02 Sepolia ETH for the client and 0.01 Sepolia ETH for the student, although actual gas needs vary.

## 7. Create a Sepolia RPC endpoint

Create an Ethereum Sepolia application with an RPC provider such as Alchemy or Infura, then copy the HTTPS RPC URL.

## 8. Store secrets securely in the Hardhat keystore

Run each command separately:

```bash
npx hardhat keystore set SEPOLIA_RPC_URL
```

Paste the Sepolia HTTPS RPC URL when prompted.

```bash
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
```

Paste the **client/admin test account** private key, including the `0x` prefix.

```bash
npx hardhat keystore set SEPOLIA_STUDENT_PRIVATE_KEY
```

Paste the **student test account** private key, including the `0x` prefix.

```bash
npx hardhat keystore set ETHERSCAN_API_KEY
```

Paste the Etherscan API key.

Do not put private keys directly inside `hardhat.config.ts` and do not screenshot them.

## 9. Deploy to Sepolia

```bash
npm run deploy:sepolia
```

Enter the Hardhat keystore password when prompted. Copy the deployed SkillChain contract address from the terminal output.

## 10. View the deployment on Sepolia Etherscan

Open Sepolia Etherscan and search for the deployed contract address. Confirm that:

- the network is Sepolia;
- the transaction succeeded;
- the creator matches the client/admin test account;
- the address is marked as a contract.

## 11. Verify the source code

```bash
npm run verify:sepolia
```

After successful verification, the contract's Solidity source and read/write functions should appear on the Etherscan **Contract** tab.

## 12. Interact with the Sepolia contract

Open:

```text
scripts/interact-sepolia.ts
```

Replace:

```ts
const CONTRACT_ADDRESS = "PASTE_YOUR_DEPLOYED_CONTRACT_ADDRESS_HERE";
```

with the real deployed address, then run:

```bash
npm run interact:sepolia
```

The script uses the first configured account as the client/admin and the second account as the student. It completes the main workflow and prints every transaction hash.

## 13. Task status values

| Value | Status |
|---:|---|
| 0 | Open |
| 1 | Accepted |
| 2 | Submitted |
| 3 | Completed |
| 4 | Cancelled |
| 5 | Disputed |
| 6 | Resolved |

## 14. Main contract functions

| Function | Purpose |
|---|---|
| `registerStudent` | Registers a student's name and skill |
| `createTask` | Creates a task and deposits ETH into escrow |
| `acceptTask` | Assigns an open task to a registered student |
| `submitWork` | Stores a link or hash representing completed work |
| `approveWorkAndReleasePayment` | Releases escrow to the student |
| `cancelOpenTask` | Cancels an unaccepted task and refunds the client |
| `refundExpiredAcceptedTask` | Refunds the client after an accepted task expires without submission |
| `raiseDispute` | Freezes the workflow and records a dispute |
| `resolveDispute` | Allows the administrator to pay the student or refund the client |
| `getTask` | Returns the complete task record |
| `getStudent` | Returns the student profile and earnings |

## 15. Recommended submission evidence

Use `SCREENSHOTS.md` as the evidence checklist and `TEST_CASES.md` as the test-results table for the report.

## Project structure

```text
skillchain/
├── contracts/
│   └── SkillChain.sol
├── test/
│   └── SkillChain.ts
├── ignition/modules/
│   └── SkillChain.ts
├── scripts/
│   ├── local-demo.ts
│   └── interact-sepolia.ts
├── screenshots/
├── hardhat.config.ts
├── package.json
├── tsconfig.json
├── TEST_CASES.md
├── SCREENSHOTS.md
└── README.md
```
