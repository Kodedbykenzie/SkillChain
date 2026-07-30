import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

/**
 * Hardhat Ignition deployment module for SkillChain.
 */
export default buildModule("SkillChainModule", (m) => {
  const skillChain = m.contract("SkillChain");

  return { skillChain };
});
