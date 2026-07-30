import { network } from "hardhat";

/**
 * Replace this placeholder after deploying SkillChain to Sepolia.
 */
const CONTRACT_ADDRESS = "0x5Ad8f3374F35f91A601a0280dbf8E74755C87187";

if (!CONTRACT_ADDRESS.startsWith("0x") || CONTRACT_ADDRESS.length !== 42) {
  throw new Error(
    "Open scripts/interact-sepolia.ts and replace CONTRACT_ADDRESS with the deployed address.",
  );
}

const { ethers } = await network.create();
const signers = await ethers.getSigners();

if (signers.length < 2) {
  throw new Error(
    "Two Sepolia accounts are required: the first is the client/admin and the second is the student.",
  );
}

const [client, student] = signers;
const skillChain = await ethers.getContractAt(
  "SkillChain",
  CONTRACT_ADDRESS,
  client,
);

console.log("\n=== SKILLCHAIN SEPOLIA INTERACTION ===");
console.log("Contract:", CONTRACT_ADDRESS);
console.log("Client/admin:", client.address);
console.log("Student:", student.address);

const existingProfile = await skillChain.getStudent(student.address);
if (!existingProfile.registered) {
  const registerTx = await skillChain
    .connect(student)
    .registerStudent("Aline", "Web Development");
  const registerReceipt = await registerTx.wait();
  console.log("Student registration tx:", registerReceipt?.hash);
} else {
  console.log("Student is already registered; skipping registration.");
}

const latestBlock = await ethers.provider.getBlock("latest");
if (latestBlock === null) throw new Error("Could not read the latest block.");

const deadline = latestBlock.timestamp + 3600;
const payment = ethers.parseEther("0.001");

const createTx = await skillChain
  .connect(client)
  .createTask(
    "Design a student event flyer",
    "Create a digital flyer for a university entrepreneurship event.",
    deadline,
    { value: payment },
  );
const createReceipt = await createTx.wait();
const taskId = await skillChain.taskCount();
console.log("Task creation tx:", createReceipt?.hash);
console.log("Task ID:", taskId.toString());

const acceptTx = await skillChain.connect(student).acceptTask(taskId);
const acceptReceipt = await acceptTx.wait();
console.log("Task acceptance tx:", acceptReceipt?.hash);

const submitTx = await skillChain
  .connect(student)
  .submitWork(taskId, "ipfs://QmSkillChainSepoliaSubmission");
const submitReceipt = await submitTx.wait();
console.log("Work submission tx:", submitReceipt?.hash);

const approveTx = await skillChain
  .connect(client)
  .approveWorkAndReleasePayment(taskId);
const approveReceipt = await approveTx.wait();
console.log("Payment release tx:", approveReceipt?.hash);

const task = await skillChain.getTask(taskId);
const profile = await skillChain.getStudent(student.address);

console.log("Final task status:", task.status.toString(), "(3 = Completed)");
console.log("Student completed tasks:", profile.completedTasks.toString());
console.log(
  "Student total earnings:",
  ethers.formatEther(profile.totalEarnings),
  "ETH",
);
console.log("=== SEPOLIA INTERACTION COMPLETE ===\n");
