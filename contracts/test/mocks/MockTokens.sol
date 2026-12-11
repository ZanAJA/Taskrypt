// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Minimal ERC20 with standard bool returns.
contract MockERC20 {
  mapping(address => uint256) public balanceOf;
  mapping(address => mapping(address => uint256)) public allowance;

  string public name = "Mock";
  string public symbol = "MOCK";
  uint8 public decimals = 18;

  function mint(address to, uint256 amount) external {
    balanceOf[to] += amount;
  }

  function approve(address spender, uint256 amount) external returns (bool) {
    allowance[msg.sender][spender] = amount;
    return true;
  }

  function transfer(address to, uint256 amount) external virtual returns (bool) {
    _move(msg.sender, to, amount);
    return true;
  }

  function transferFrom(address from, address to, uint256 amount) external virtual returns (bool) {
    uint256 a = allowance[from][msg.sender];
    if (a != type(uint256).max) {
      allowance[from][msg.sender] = a - amount;
    }
    _move(from, to, amount);
    return true;
  }

  function _move(address from, address to, uint256 amount) internal {
    balanceOf[from] -= amount;
    balanceOf[to] += amount;
  }
}

/// @notice USDT-like ERC20 that does not return a bool from transfer/transferFrom.
contract NoReturnERC20 {
  mapping(address => uint256) public balanceOf;
  mapping(address => mapping(address => uint256)) public allowance;

  function mint(address to, uint256 amount) external {
    balanceOf[to] += amount;
  }

  function approve(address spender, uint256 amount) external {
    allowance[msg.sender][spender] = amount;
  }

  function transfer(address to, uint256 amount) external {
    balanceOf[msg.sender] -= amount;
    balanceOf[to] += amount;
  }

  function transferFrom(address from, address to, uint256 amount) external {
    uint256 a = allowance[from][msg.sender];
    if (a != type(uint256).max) {
      allowance[from][msg.sender] = a - amount;
    }
    balanceOf[from] -= amount;
    balanceOf[to] += amount;
  }
}

/// @notice Token that always returns false from transfer/transferFrom.
contract ReturnsFalseERC20 is MockERC20 {
  function transfer(address, uint256) external pure override returns (bool) {
    return false;
  }

  function transferFrom(address, address, uint256) external pure override returns (bool) {
    return false;
  }
}

/// @notice Token that takes a 1% fee on transferFrom (fee-on-transfer).
contract FeeOnTransferERC20 is MockERC20 {
  uint16 public constant FEE_BPS = 100; // 1%

  function transferFrom(address from, address to, uint256 amount) external override returns (bool) {
    uint256 a = allowance[from][msg.sender];
    if (a != type(uint256).max) {
      allowance[from][msg.sender] = a - amount;
    }
    uint256 fee = (amount * FEE_BPS) / 10_000;
    balanceOf[from] -= amount;
    balanceOf[to] += amount - fee;
    // fee is burned for simplicity
    return true;
  }
}

interface IReentrancyTarget {
  function cancelOpen(uint256 id) external;
}

/// @notice Token that re-enters the caller during transferFrom to test the guard.
contract ReentrantERC20 is MockERC20 {
  IReentrancyTarget public target;
  uint256 public reentryId;
  bool public attack;

  function arm(address t, uint256 id) external {
    target = IReentrancyTarget(t);
    reentryId = id;
    attack = true;
  }

  function transferFrom(address from, address to, uint256 amount) external override returns (bool) {
    if (attack) {
      attack = false;
      target.cancelOpen(reentryId);
    }
    uint256 a = allowance[from][msg.sender];
    if (a != type(uint256).max) {
      allowance[from][msg.sender] = a - amount;
    }
    _move(from, to, amount);
    return true;
  }
}

/// @notice Receiver that rejects ETH, used to test _pay failure on ETH.
contract RevertingReceiver {
  receive() external payable {
    revert("nope");
  }
}
