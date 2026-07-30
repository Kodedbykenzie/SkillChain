import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();

const PAYMENT = ethers.parseEther("1");
const TITLE = "Build a portfolio website";
const DESCRIPTION = "Create a responsive portfolio website for a student client.";
const SUBMISSION = "ipfs://QmSkillChainSubmissionHash";

async function deploySkillChainFixture() {
  const [administrator, student, secondStudent, outsider] =
    await ethers.getSigners();

  const skillChain = await ethers.deployContract("SkillChain");
  await skillChain.waitForDeployment();

  return {
    skillChain,
    administrator,
    student,
    secondStudent,
    outsider,
  };
}

async function createOpenTask(
  skillChain: any,
  client: any,
  deadline?: number,
) {
  const taskDeadline =
    deadline ?? (await networkHelpers.time.latest()) + 60 * 60;

  await skillChain
    .connect(client)
    .createTask(TITLE, DESCRIPTION, taskDeadline, { value: PAYMENT });

  return { taskId: 1n, deadline: taskDeadline };
}

async function createAcceptedTask() {
  const fixture = await networkHelpers.loadFixture(deploySkillChainFixture);
  const { skillChain, administrator, student } = fixture;

  await skillChain
    .connect(student)
    .registerStudent("Aline", "Web Development");

  const { taskId, deadline } = await createOpenTask(
    skillChain,
    administrator,
  );

  await skillChain.connect(student).acceptTask(taskId);

  return { ...fixture, taskId, deadline };
}

describe("SkillChain", function () {
  describe("Deployment", function () {
    it("sets the deployer as administrator", async function () {
      const { skillChain, administrator } =
        await networkHelpers.loadFixture(deploySkillChainFixture);

      expect(await skillChain.administrator()).to.equal(administrator.address);
    });
  });

  describe("Student registration", function () {
    it("registers a student and stores the profile", async function () {
      const { skillChain, student } =
        await networkHelpers.loadFixture(deploySkillChainFixture);

      await expect(
        skillChain
          .connect(student)
          .registerStudent("Aline", "Web Development"),
      )
        .to.emit(skillChain, "StudentRegistered")
        .withArgs(student.address, "Aline", "Web Development");

      const profile = await skillChain.getStudent(student.address);
      expect(profile.name).to.equal("Aline");
      expect(profile.skill).to.equal("Web Development");
      expect(profile.registered).to.equal(true);
      expect(profile.completedTasks).to.equal(0n);
      expect(profile.totalEarnings).to.equal(0n);
    });

    it("rejects empty registration fields", async function () {
      const { skillChain, student } =
        await networkHelpers.loadFixture(deploySkillChainFixture);

      await expect(
        skillChain.connect(student).registerStudent("", "Design"),
      ).to.be.revertedWithCustomError(skillChain, "EmptyField");
    });

    it("prevents duplicate registration", async function () {
      const { skillChain, student } =
        await networkHelpers.loadFixture(deploySkillChainFixture);

      await skillChain
        .connect(student)
        .registerStudent("Aline", "Web Development");

      await expect(
        skillChain.connect(student).registerStudent("Aline", "Design"),
      ).to.be.revertedWithCustomError(skillChain, "AlreadyRegistered");
    });
  });

  describe("Task creation", function () {
    it("creates a task and holds the payment in escrow", async function () {
      const { skillChain, administrator } =
        await networkHelpers.loadFixture(deploySkillChainFixture);
      const deadline = (await networkHelpers.time.latest()) + 3600;

      await expect(
        skillChain
          .connect(administrator)
          .createTask(TITLE, DESCRIPTION, deadline, { value: PAYMENT }),
      )
        .to.emit(skillChain, "TaskCreated")
        .withArgs(1n, administrator.address, PAYMENT, deadline);

      const task = await skillChain.getTask(1n);
      expect(task.client).to.equal(administrator.address);
      expect(task.payment).to.equal(PAYMENT);
      expect(task.status).to.equal(0n); // Open
      expect(await skillChain.getContractBalance()).to.equal(PAYMENT);
    });

    it("rejects a task without payment", async function () {
      const { skillChain, administrator } =
        await networkHelpers.loadFixture(deploySkillChainFixture);
      const deadline = (await networkHelpers.time.latest()) + 3600;

      await expect(
        skillChain
          .connect(administrator)
          .createTask(TITLE, DESCRIPTION, deadline),
      ).to.be.revertedWithCustomError(skillChain, "PaymentRequired");
    });

    it("rejects a deadline that is not in the future", async function () {
      const { skillChain, administrator } =
        await networkHelpers.loadFixture(deploySkillChainFixture);
      const currentTime = await networkHelpers.time.latest();

      await expect(
        skillChain
          .connect(administrator)
          .createTask(TITLE, DESCRIPTION, currentTime, { value: PAYMENT }),
      ).to.be.revertedWithCustomError(skillChain, "InvalidDeadline");
    });
  });

  describe("Task acceptance", function () {
    it("allows a registered student to accept an open task", async function () {
      const { skillChain, administrator, student } =
        await networkHelpers.loadFixture(deploySkillChainFixture);

      await skillChain
        .connect(student)
        .registerStudent("Aline", "Web Development");
      await createOpenTask(skillChain, administrator);

      await expect(skillChain.connect(student).acceptTask(1n))
        .to.emit(skillChain, "TaskAccepted")
        .withArgs(1n, student.address);

      const task = await skillChain.getTask(1n);
      expect(task.student).to.equal(student.address);
      expect(task.status).to.equal(1n); // Accepted
    });

    it("prevents an unregistered user from accepting a task", async function () {
      const { skillChain, administrator, outsider } =
        await networkHelpers.loadFixture(deploySkillChainFixture);

      await createOpenTask(skillChain, administrator);

      await expect(
        skillChain.connect(outsider).acceptTask(1n),
      ).to.be.revertedWithCustomError(skillChain, "NotRegistered");
    });

    it("prevents the client from accepting their own task", async function () {
      const { skillChain, administrator } =
        await networkHelpers.loadFixture(deploySkillChainFixture);

      await skillChain
        .connect(administrator)
        .registerStudent("Client", "Programming");
      await createOpenTask(skillChain, administrator);

      await expect(
        skillChain.connect(administrator).acceptTask(1n),
      ).to.be.revertedWithCustomError(
        skillChain,
        "ClientCannotAcceptOwnTask",
      );
    });

    it("prevents another student from accepting an assigned task", async function () {
      const { skillChain, administrator, student, secondStudent } =
        await networkHelpers.loadFixture(deploySkillChainFixture);

      await skillChain
        .connect(student)
        .registerStudent("Aline", "Web Development");
      await skillChain
        .connect(secondStudent)
        .registerStudent("Kevin", "Graphic Design");
      await createOpenTask(skillChain, administrator);
      await skillChain.connect(student).acceptTask(1n);

      await expect(
        skillChain.connect(secondStudent).acceptTask(1n),
      ).to.be.revertedWithCustomError(skillChain, "InvalidStatus");
    });
  });

  describe("Work submission", function () {
    it("allows only the assigned student to submit work", async function () {
      const { skillChain, student, taskId } = await createAcceptedTask();

      await expect(skillChain.connect(student).submitWork(taskId, SUBMISSION))
        .to.emit(skillChain, "WorkSubmitted")
        .withArgs(taskId, student.address, SUBMISSION);

      const task = await skillChain.getTask(taskId);
      expect(task.submissionReference).to.equal(SUBMISSION);
      expect(task.status).to.equal(2n); // Submitted
    });

    it("rejects a submission from an unauthorized address", async function () {
      const { skillChain, outsider, taskId } = await createAcceptedTask();

      await expect(
        skillChain.connect(outsider).submitWork(taskId, SUBMISSION),
      ).to.be.revertedWithCustomError(skillChain, "NotAssignedStudent");
    });
  });

  describe("Escrow payment release", function () {
    it("releases payment after client approval and updates student records", async function () {
      const { skillChain, administrator, student, taskId } =
        await createAcceptedTask();

      await skillChain.connect(student).submitWork(taskId, SUBMISSION);
      const balanceBefore = await ethers.provider.getBalance(student.address);

      await expect(
        skillChain.connect(administrator).approveWorkAndReleasePayment(taskId),
      )
        .to.emit(skillChain, "PaymentReleased")
        .withArgs(taskId, student.address, PAYMENT);

      const balanceAfter = await ethers.provider.getBalance(student.address);
      const profile = await skillChain.getStudent(student.address);
      const task = await skillChain.getTask(taskId);

      expect(balanceAfter - balanceBefore).to.equal(PAYMENT);
      expect(profile.completedTasks).to.equal(1n);
      expect(profile.totalEarnings).to.equal(PAYMENT);
      expect(task.status).to.equal(3n); // Completed
      expect(await skillChain.getContractBalance()).to.equal(0n);
    });

    it("prevents unauthorized payment approval", async function () {
      const { skillChain, student, outsider, taskId } =
        await createAcceptedTask();
      await skillChain.connect(student).submitWork(taskId, SUBMISSION);

      await expect(
        skillChain.connect(outsider).approveWorkAndReleasePayment(taskId),
      ).to.be.revertedWithCustomError(skillChain, "NotTaskClient");
    });

    it("prevents payment from being released twice", async function () {
      const { skillChain, administrator, student, taskId } =
        await createAcceptedTask();
      await skillChain.connect(student).submitWork(taskId, SUBMISSION);
      await skillChain
        .connect(administrator)
        .approveWorkAndReleasePayment(taskId);

      await expect(
        skillChain.connect(administrator).approveWorkAndReleasePayment(taskId),
      ).to.be.revertedWithCustomError(skillChain, "InvalidStatus");
    });
  });

  describe("Cancellation and deadline refunds", function () {
    it("allows a client to cancel an open task and receive a refund", async function () {
      const { skillChain, administrator } =
        await networkHelpers.loadFixture(deploySkillChainFixture);
      await createOpenTask(skillChain, administrator);

      await expect(skillChain.connect(administrator).cancelOpenTask(1n))
        .to.emit(skillChain, "TaskCancelled")
        .withArgs(1n, administrator.address, PAYMENT);

      expect((await skillChain.getTask(1n)).status).to.equal(4n);
      expect(await skillChain.getContractBalance()).to.equal(0n);
    });

    it("prevents cancellation after a student has accepted", async function () {
      const { skillChain, administrator, taskId } =
        await createAcceptedTask();

      await expect(
        skillChain.connect(administrator).cancelOpenTask(taskId),
      ).to.be.revertedWithCustomError(skillChain, "InvalidStatus");
    });

    it("refunds an accepted task after its deadline passes", async function () {
      const { skillChain, administrator, taskId, deadline } =
        await createAcceptedTask();

      await networkHelpers.time.increaseTo(deadline + 1);

      await expect(
        skillChain.connect(administrator).refundExpiredAcceptedTask(taskId),
      )
        .to.emit(skillChain, "ExpiredTaskRefunded")
        .withArgs(taskId, administrator.address, PAYMENT);

      expect((await skillChain.getTask(taskId)).status).to.equal(4n);
      expect(await skillChain.getContractBalance()).to.equal(0n);
    });

    it("rejects an expiry refund before the deadline", async function () {
      const { skillChain, administrator, taskId } =
        await createAcceptedTask();

      await expect(
        skillChain.connect(administrator).refundExpiredAcceptedTask(taskId),
      ).to.be.revertedWithCustomError(skillChain, "DeadlineNotPassed");
    });
  });

  describe("Dispute resolution", function () {
    it("allows a task participant to raise a dispute", async function () {
      const { skillChain, student, taskId } = await createAcceptedTask();

      await expect(
        skillChain
          .connect(student)
          .raiseDispute(taskId, "The client changed the requirements."),
      )
        .to.emit(skillChain, "DisputeRaised")
        .withArgs(
          taskId,
          student.address,
          "The client changed the requirements.",
        );

      expect((await skillChain.getTask(taskId)).status).to.equal(5n);
    });

    it("allows only the administrator to resolve a dispute", async function () {
      const { skillChain, student, outsider, taskId } =
        await createAcceptedTask();
      await skillChain
        .connect(student)
        .raiseDispute(taskId, "Payment disagreement");

      await expect(
        skillChain.connect(outsider).resolveDispute(taskId, true),
      ).to.be.revertedWithCustomError(skillChain, "Unauthorized");
    });

    it("can resolve a dispute by paying the student", async function () {
      const { skillChain, administrator, student, taskId } =
        await createAcceptedTask();
      await skillChain
        .connect(student)
        .raiseDispute(taskId, "Completed work was not reviewed");

      await expect(
        skillChain.connect(administrator).resolveDispute(taskId, true),
      )
        .to.emit(skillChain, "DisputeResolved")
        .withArgs(taskId, student.address, PAYMENT, true);

      const profile = await skillChain.getStudent(student.address);
      expect(profile.completedTasks).to.equal(1n);
      expect(profile.totalEarnings).to.equal(PAYMENT);
      expect((await skillChain.getTask(taskId)).status).to.equal(6n);
    });

    it("can resolve a dispute by refunding the client", async function () {
      const { skillChain, administrator, student, taskId } =
        await createAcceptedTask();
      await skillChain
        .connect(administrator)
        .raiseDispute(taskId, "The submitted work does not meet requirements");

      await expect(
        skillChain.connect(administrator).resolveDispute(taskId, false),
      )
        .to.emit(skillChain, "DisputeResolved")
        .withArgs(taskId, administrator.address, PAYMENT, false);

      const profile = await skillChain.getStudent(student.address);
      expect(profile.completedTasks).to.equal(0n);
      expect(profile.totalEarnings).to.equal(0n);
      expect(await skillChain.getContractBalance()).to.equal(0n);
    });
  });

  describe("Additional security checks", function () {
    it("rejects direct ETH transfers", async function () {
      const { skillChain, administrator } =
        await networkHelpers.loadFixture(deploySkillChainFixture);

      await expect(
        administrator.sendTransaction({
          to: await skillChain.getAddress(),
          value: PAYMENT,
        }),
      ).to.be.revertedWithCustomError(
        skillChain,
        "DirectPaymentsNotAllowed",
      );
    });

    it("rejects an invalid task identifier", async function () {
      const { skillChain } =
        await networkHelpers.loadFixture(deploySkillChainFixture);

      await expect(skillChain.getTask(99n)).to.be.revertedWithCustomError(
        skillChain,
        "TaskDoesNotExist",
      );
    });
  });
});
