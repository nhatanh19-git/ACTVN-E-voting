import type { HardhatUserConfig } from 'hardhat/config';
import '@nomicfoundation/hardhat-toolbox';

/**
 * Cấu hình Hardhat CHỈ dành cho mạng local / mạng riêng nội bộ.
 * Không cấu hình bất kỳ mạng công khai (Mainnet, Sepolia, Holesky...) nào
 * theo ràng buộc kiến trúc của ACTVN E-Voting.
 */
const config: HardhatUserConfig = {
  solidity: {
    version: '0.8.24',
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  defaultNetwork: 'hardhat',
  networks: {
    hardhat: {
      chainId: 31337,
    },
    localhost: {
      url: 'http://127.0.0.1:8545',
      chainId: 31337,
    },
  },
};

export default config;
