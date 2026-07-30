// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title SkillChain
 * @author Precious Mozia
 * @notice A blockchain-based skill monetization and escrow payment platform
 *         for university students.
 * @dev Clients deposit ETH when creating tasks. The contract holds the ETH
 *      until work is approved, cancelled, refunded after expiry, or resolved
 *      through the dispute process.
 */
contract SkillChain is ReentrancyGuard {
    /// @notice Address allowed to resolve disputes.
    address public immutable administrator;

    /// @notice Total number of tasks created.
    uint256 public taskCount;

    /**
     * @notice Represents the lifecycle of a task.
     * Open -> Accepted -> Submitted -> Completed
     * Open -> Cancelled
     * Accepted -> Cancelled after expiry
     * Accepted/Submitted -> Disputed -> Resolved
     */
    enum TaskStatus {
        Open,
        Accepted,
        Submitted,
        Completed,
        Cancelled,
        Disputed,
        Resolved
    }

    /// @notice Stores a registered student's public platform information.
    struct Student {
        string name;
        string skill;
        bool registered;
        uint256 completedTasks;
        uint256 totalEarnings;
    }

    /// @notice Stores the complete on-chain record of a client task.
    struct Task {
        uint256 id;
        address payable client;
        address payable student;
        string title;
        string description;
        string submissionReference;
        string disputeReason;
        uint256 payment;
        uint256 deadline;
        TaskStatus status;
    }

    mapping(address => Student) private students;
    mapping(uint256 => Task) private tasks;

    // ----------------------------- Custom errors -----------------------------

    error EmptyField();
    error AlreadyRegistered();
    error NotRegistered();
    error PaymentRequired();
    error InvalidDeadline();
    error TaskDoesNotExist();
    error InvalidStatus();
    error NotTaskClient();
    error NotAssignedStudent();
    error ClientCannotAcceptOwnTask();
    error DeadlinePassed();
    error DeadlineNotPassed();
    error Unauthorized();
    error InvalidDisputeReason();
    error TransferFailed();
    error DirectPaymentsNotAllowed();

    // -------------------------------- Events ---------------------------------

    event StudentRegistered(
        address indexed student,
        string name,
        string skill
    );

    event TaskCreated(
        uint256 indexed taskId,
        address indexed client,
        uint256 payment,
        uint256 deadline
    );

    event TaskAccepted(uint256 indexed taskId, address indexed student);

    event WorkSubmitted(
        uint256 indexed taskId,
        address indexed student,
        string submissionReference
    );

    event PaymentReleased(
        uint256 indexed taskId,
        address indexed student,
        uint256 amount
    );

    event TaskCancelled(
        uint256 indexed taskId,
        address indexed client,
        uint256 refundAmount
    );

    event ExpiredTaskRefunded(
        uint256 indexed taskId,
        address indexed client,
        uint256 refundAmount
    );

    event DisputeRaised(
        uint256 indexed taskId,
        address indexed raisedBy,
        string reason
    );

    event DisputeResolved(
        uint256 indexed taskId,
        address indexed recipient,
        uint256 amount,
        bool paidToStudent
    );

    constructor() {
        administrator = msg.sender;
    }

    // ------------------------------- Modifiers -------------------------------

    modifier taskExists(uint256 taskId) {
        if (taskId == 0 || taskId > taskCount) revert TaskDoesNotExist();
        _;
    }

    modifier onlyAdministrator() {
        if (msg.sender != administrator) revert Unauthorized();
        _;
    }

    // -------------------------- Student functionality -------------------------

    /**
     * @notice Registers the caller as a student service provider.
     * @param name Student's display name.
     * @param skill Student's primary marketable skill.
     */
    function registerStudent(
        string calldata name,
        string calldata skill
    ) external {
        if (bytes(name).length == 0 || bytes(skill).length == 0) {
            revert EmptyField();
        }
        if (students[msg.sender].registered) revert AlreadyRegistered();

        students[msg.sender] = Student({
            name: name,
            skill: skill,
            registered: true,
            completedTasks: 0,
            totalEarnings: 0
        });

        emit StudentRegistered(msg.sender, name, skill);
    }

    /**
     * @notice Returns a student's stored profile.
     * @param studentAddress Wallet address of the student.
     */
    function getStudent(
        address studentAddress
    ) external view returns (Student memory) {
        return students[studentAddress];
    }

    // ---------------------------- Task functionality --------------------------

    /**
     * @notice Creates a task and locks the attached ETH in escrow.
     * @param title Short task title.
     * @param description Detailed description of the work.
     * @param deadline Unix timestamp by which work must be submitted.
     * @return taskId The newly created task identifier.
     */
    function createTask(
        string calldata title,
        string calldata description,
        uint256 deadline
    ) external payable returns (uint256 taskId) {
        if (bytes(title).length == 0 || bytes(description).length == 0) {
            revert EmptyField();
        }
        if (msg.value == 0) revert PaymentRequired();
        if (deadline <= block.timestamp) revert InvalidDeadline();

        taskId = ++taskCount;

        tasks[taskId] = Task({
            id: taskId,
            client: payable(msg.sender),
            student: payable(address(0)),
            title: title,
            description: description,
            submissionReference: "",
            disputeReason: "",
            payment: msg.value,
            deadline: deadline,
            status: TaskStatus.Open
        });

        emit TaskCreated(taskId, msg.sender, msg.value, deadline);
    }

    /**
     * @notice Allows a registered student to accept an open task.
     * @param taskId Identifier of the task being accepted.
     */
    function acceptTask(uint256 taskId) external taskExists(taskId) {
        Task storage task = tasks[taskId];

        if (!students[msg.sender].registered) revert NotRegistered();
        if (task.status != TaskStatus.Open) revert InvalidStatus();
        if (msg.sender == task.client) revert ClientCannotAcceptOwnTask();
        if (block.timestamp >= task.deadline) revert DeadlinePassed();

        task.student = payable(msg.sender);
        task.status = TaskStatus.Accepted;

        emit TaskAccepted(taskId, msg.sender);
    }

    /**
     * @notice Allows the assigned student to submit a work link or file hash.
     * @param taskId Identifier of the accepted task.
     * @param submissionReference GitHub, IPFS, cloud-storage link, or file hash.
     */
    function submitWork(
        uint256 taskId,
        string calldata submissionReference
    ) external taskExists(taskId) {
        Task storage task = tasks[taskId];

        if (msg.sender != task.student) revert NotAssignedStudent();
        if (task.status != TaskStatus.Accepted) revert InvalidStatus();
        if (bytes(submissionReference).length == 0) revert EmptyField();
        if (block.timestamp > task.deadline) revert DeadlinePassed();

        task.submissionReference = submissionReference;
        task.status = TaskStatus.Submitted;

        emit WorkSubmitted(taskId, msg.sender, submissionReference);
    }

    /**
     * @notice Approves submitted work and releases escrowed ETH to the student.
     * @dev Uses checks-effects-interactions and ReentrancyGuard.
     * @param taskId Identifier of the submitted task.
     */
    function approveWorkAndReleasePayment(
        uint256 taskId
    ) external nonReentrant taskExists(taskId) {
        Task storage task = tasks[taskId];

        if (msg.sender != task.client) revert NotTaskClient();
        if (task.status != TaskStatus.Submitted) revert InvalidStatus();

        uint256 amount = task.payment;
        address payable recipient = task.student;

        // Effects are completed before the external ETH transfer.
        task.status = TaskStatus.Completed;
        students[recipient].completedTasks += 1;
        students[recipient].totalEarnings += amount;

        (bool success, ) = recipient.call{value: amount}("");
        if (!success) revert TransferFailed();

        emit PaymentReleased(taskId, recipient, amount);
    }

    /**
     * @notice Cancels an open task and refunds the client.
     * @param taskId Identifier of the open task.
     */
    function cancelOpenTask(
        uint256 taskId
    ) external nonReentrant taskExists(taskId) {
        Task storage task = tasks[taskId];

        if (msg.sender != task.client) revert NotTaskClient();
        if (task.status != TaskStatus.Open) revert InvalidStatus();

        uint256 amount = task.payment;
        task.status = TaskStatus.Cancelled;

        (bool success, ) = task.client.call{value: amount}("");
        if (!success) revert TransferFailed();

        emit TaskCancelled(taskId, task.client, amount);
    }

    /**
     * @notice Refunds the client when an accepted task passes its deadline
     *         without a work submission.
     * @param taskId Identifier of the expired accepted task.
     */
    function refundExpiredAcceptedTask(
        uint256 taskId
    ) external nonReentrant taskExists(taskId) {
        Task storage task = tasks[taskId];

        if (msg.sender != task.client) revert NotTaskClient();
        if (task.status != TaskStatus.Accepted) revert InvalidStatus();
        if (block.timestamp <= task.deadline) revert DeadlineNotPassed();

        uint256 amount = task.payment;
        task.status = TaskStatus.Cancelled;

        (bool success, ) = task.client.call{value: amount}("");
        if (!success) revert TransferFailed();

        emit ExpiredTaskRefunded(taskId, task.client, amount);
    }

    // --------------------------- Dispute functionality ------------------------

    /**
     * @notice Allows the client or assigned student to freeze funds by opening
     *         a dispute while a task is accepted or submitted.
     * @param taskId Identifier of the task.
     * @param reason Human-readable reason for the dispute.
     */
    function raiseDispute(
        uint256 taskId,
        string calldata reason
    ) external taskExists(taskId) {
        Task storage task = tasks[taskId];

        if (msg.sender != task.client && msg.sender != task.student) {
            revert Unauthorized();
        }
        if (
            task.status != TaskStatus.Accepted &&
            task.status != TaskStatus.Submitted
        ) {
            revert InvalidStatus();
        }
        if (bytes(reason).length == 0) revert InvalidDisputeReason();

        task.disputeReason = reason;
        task.status = TaskStatus.Disputed;

        emit DisputeRaised(taskId, msg.sender, reason);
    }

    /**
     * @notice Resolves a dispute by sending the escrow to either the student
     *         or the client.
     * @param taskId Identifier of the disputed task.
     * @param payStudent True to pay the student; false to refund the client.
     */
    function resolveDispute(
        uint256 taskId,
        bool payStudent
    ) external onlyAdministrator nonReentrant taskExists(taskId) {
        Task storage task = tasks[taskId];

        if (task.status != TaskStatus.Disputed) revert InvalidStatus();

        uint256 amount = task.payment;
        address payable recipient = payStudent ? task.student : task.client;

        task.status = TaskStatus.Resolved;

        if (payStudent) {
            students[task.student].completedTasks += 1;
            students[task.student].totalEarnings += amount;
        }

        (bool success, ) = recipient.call{value: amount}("");
        if (!success) revert TransferFailed();

        emit DisputeResolved(taskId, recipient, amount, payStudent);
    }

    // ------------------------------ View helpers ------------------------------

    /**
     * @notice Returns the full stored record of a task.
     * @param taskId Identifier of the task.
     */
    function getTask(
        uint256 taskId
    ) external view taskExists(taskId) returns (Task memory) {
        return tasks[taskId];
    }

    /// @notice Returns the amount of ETH currently held in escrow.
    function getContractBalance() external view returns (uint256) {
        return address(this).balance;
    }

    /// @dev Prevents accidental ETH transfers that are not tied to a task.
    receive() external payable {
        revert DirectPaymentsNotAllowed();
    }

    /// @dev Rejects calls to unknown functions and accidental ETH transfers.
    fallback() external payable {
        revert DirectPaymentsNotAllowed();
    }
}
