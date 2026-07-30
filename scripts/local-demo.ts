import { network } from "hardhat";

const { ethers } = await network.create();
const [client, student] = await ethers.getSigners();

console.log("\n=== SKILLCHAIN LOCAL DEMO ===");
console.log("Client:", client.address);
console.log("Student:", student.address);

const skillChain = await ethers.deployContract("SkillChain", [], client);
await skillChain.waitForDeployment();
const contractAddress = await skillChain.getAddress();
console.log("Contract deployed to:", contractAddress);

let tx = await skillChain
  .connect(student)
  .registerStudent("Aline", "Web Development");
let receipt = await tx.wait();
console.log("Student registration tx:", receipt?.hash);

const latestBlock = await ethers.provider.getBlock("latest");
if (latestBlock === null) throw new Error("Could not read the latest block.");
const deadline = latestBlock.timestamp + 3600;
const payment = ethers.parseEther("0.01");

tx = await skillChain
  .connect(client)
  .createTask(
    "Build a portfolio website",
    "Create a responsive portfolio website for a university student.",
    deadline,
    { value: payment },
  );
receipt = await tx.wait();
const taskId = await skillChain.taskCount();
console.log("Task creation tx:", receipt?.hash);
console.log("Created task ID:", taskId.toString());
console.log(
  "Escrow balance:",
  ethers.formatEther(await skillChain.getContractBalance()),
  "ETH",
);

tx = await skillChain.connect(student).acceptTask(taskId);
receipt = await tx.wait();
console.log("Task acceptance tx:", receipt?.hash);

tx = await skillChain
  .connect(student)
  .submitWork(taskId, "ipfs://QmSkillChainDemoSubmission");
receipt = await tx.wait();
console.log("Work submission tx:", receipt?.hash);

tx = await skillChain
  .connect(client)
  .approveWorkAndReleasePayment(taskId);
receipt = await tx.wait();
console.log("Payment release tx:", receipt?.hash);

const task = await skillChain.getTask(taskId);
const profile = await skillChain.getStudent(student.address);

console.log("Final task status:", task.status.toString(), "(3 = Completed)");
console.log("Student completed tasks:", profile.completedTasks.toString());
console.log(
  "Student total earnings:",
  ethers.formatEther(profile.totalEarnings),
  "ETH",
);
console.log(
  "Final escrow balance:",
  ethers.formatEther(await skillChain.getContractBalance()),
  "ETH",
);
console.log("=== DEMO COMPLETE ===\n");
