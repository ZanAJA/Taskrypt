// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import { Test } from "forge-std/Test.sol";
import { BountyBoard } from "../src/BountyBoard.sol";

/// @notice Drives random sequences of lifecycle calls against the board. Invalid
///         transitions are swallowed so the fuzzer explores reachable states only.
contract BountyBoardHandler is Test {
  BountyBoard public board;

  address internal constant POSTER = address(0x9051E5);
  address internal constant HUNTER = address(0x80417E5);

  uint256 public count;

  constructor(BountyBoard _board) {
    board = _board;
    vm.deal(POSTER, 10_000_000 ether);
  }

  function createBounty(uint256 amountSeed) public {
    uint256 amount = bound(amountSeed, 1, 100 ether);
    vm.prank(POSTER);
    try board.createBounty{ value: amount }(address(0), amount, block.timestamp + 3650 days, "") {
      count++;
    } catch {}
  }

  function claim(uint256 idSeed) public {
    if (count == 0) return;
    vm.prank(HUNTER);
    try board.claimBounty(idSeed % count) {} catch {}
  }

  function submit(uint256 idSeed) public {
    if (count == 0) return;
    vm.prank(HUNTER);
    try board.submitWork(idSeed % count, keccak256(abi.encode(idSeed))) {} catch {}
  }

  function approve(uint256 idSeed) public {
    if (count == 0) return;
    vm.prank(POSTER);
    try board.approveSubmission(idSeed % count) {} catch {}
  }

  function dispute(uint256 idSeed) public {
    if (count == 0) return;
    vm.prank(HUNTER);
    try board.raiseDispute(idSeed % count) {} catch {}
  }

  function cancel(uint256 idSeed) public {
    if (count == 0) return;
    vm.prank(POSTER);
    try board.cancelOpen(idSeed % count) {} catch {}
  }
}

contract BountyBoardInvariantTest is Test {
  BountyBoard private board;
  BountyBoardHandler private handler;

  function setUp() public {
    // No fee configured: escrow must equal the sum of active bounty amounts exactly.
    board = new BountyBoard(address(0xA1B), 3 days, 30 days, 7 days);
    handler = new BountyBoardHandler(board);
    targetContract(address(handler));
  }

  /// @notice The contract's ETH balance must always equal the total escrow still
  ///         owed across bounties in non-terminal states. Any drift signals a
  ///         double-spend, a leak, or a stuck-funds bug.
  function invariant_escrowMatchesActiveBounties() public view {
    uint256 total = board.bountyCount();
    BountyBoard.Bounty[] memory all = board.getBountiesPage(0, total);

    uint256 expected;
    for (uint256 i = 0; i < all.length; i++) {
      BountyBoard.Status s = all[i].status;
      if (
        s == BountyBoard.Status.Open ||
        s == BountyBoard.Status.Claimed ||
        s == BountyBoard.Status.Submitted ||
        s == BountyBoard.Status.Disputed
      ) {
        expected += all[i].amount;
      }
    }

    assertEq(address(board).balance, expected);
  }
}
