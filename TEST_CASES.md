# SkillChain Test Cases

| ID | Test case | Expected outcome |
|---|---|---|
| TC-01 | Deploy contract | Deployer becomes administrator |
| TC-02 | Register student | Profile is stored and event emitted |
| TC-03 | Register with empty field | Transaction reverts |
| TC-04 | Register twice | Transaction reverts |
| TC-05 | Create task with ETH | Task is open and ETH is held in escrow |
| TC-06 | Create task without ETH | Transaction reverts |
| TC-07 | Create task with expired deadline | Transaction reverts |
| TC-08 | Registered student accepts task | Student is assigned; status becomes Accepted |
| TC-09 | Unregistered user accepts task | Transaction reverts |
| TC-10 | Client accepts own task | Transaction reverts |
| TC-11 | Second student accepts assigned task | Transaction reverts |
| TC-12 | Assigned student submits work | Reference is stored; status becomes Submitted |
| TC-13 | Unauthorized user submits work | Transaction reverts |
| TC-14 | Client approves submitted work | Student receives ETH; status becomes Completed |
| TC-15 | Unauthorized user approves work | Transaction reverts |
| TC-16 | Release payment twice | Second transaction reverts |
| TC-17 | Client cancels open task | Client is refunded; status becomes Cancelled |
| TC-18 | Client cancels accepted task | Transaction reverts |
| TC-19 | Refund accepted task after deadline | Client is refunded |
| TC-20 | Refund before deadline | Transaction reverts |
| TC-21 | Participant raises dispute | Funds remain locked; status becomes Disputed |
| TC-22 | Non-admin resolves dispute | Transaction reverts |
| TC-23 | Admin resolves in student's favour | Student receives payment |
| TC-24 | Admin resolves in client's favour | Client receives refund |
| TC-25 | Send ETH directly to contract | Transaction reverts |
| TC-26 | Read nonexistent task | Call reverts |

Fill in the **Actual result** and **Pass/Fail** columns in the final report after running `npm test`.
