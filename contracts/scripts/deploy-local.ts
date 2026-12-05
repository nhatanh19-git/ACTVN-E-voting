import { ethers } from 'hardhat';

async function main() {
  const [deployer, committee, supervisor, anchorWriter] =
    await ethers.getSigners();

  console.log('Deploying ACTVNElectionAnchor to local Hardhat network...');
  console.log('Admin (Deployer):', deployer.address);
  console.log('Committee:', committee.address);
  console.log('Supervisor:', supervisor.address);
  console.log('AnchorWriter:', anchorWriter.address);

  const Factory = await ethers.getContractFactory('ACTVNElectionAnchor');
  const contract = await Factory.deploy(
    committee.address,
    supervisor.address,
    anchorWriter.address,
  );
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log('ACTVNElectionAnchor deployed at:', address);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
