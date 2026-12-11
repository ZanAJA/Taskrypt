// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import { Test } from "forge-std/Test.sol";
import { BountyBoard } from "../src/BountyBoard.sol";
import {
  MockERC20,
  NoReturnERC20,
  ReturnsFalseERC20,
  FeeOnTransferERC20,
  ReentrantERC20,
  RevertingReceiver
} from "./mocks/MockTokens.sol";

contract BountyBoardTest is Test {
  BountyBoard private board;

  address private poster = address(0xA11CE);
  address private hunter = address(0xB0B);
  address private otherHunter = address(0xB0B2);
  address private arbitrator = address(0xCAFE);
  address private stranger = address(0xDEAD);
  address private newOwner = address(0x0A11);
  address private feeRecipient = address(0xFEE);

  uint256 private constant REWARD = 1 ether;
  uint256 private constant REVIEW_PERIOD = 3 days;
  uint256 private constant DISPUTE_TIMEOUT = 30 days;
  uint256 private constant CLAIM_GRACE = 5 days;

  string private constant URI = "ipfs://bounty-metadata";

  function setUp() public {
    board = new BountyBoard(arbitrator, REVIEW_PERIOD, DISPUTE_TIMEOUT, CLAIM_GRACE);
    vm.deal(poster, 10 ether);
    vm.deal(hunter, 1 ether);
    vm.deal(otherHunter, 1 ether);
  }

  // -------------------- Constructor --------------------

  function testRevertConstructorZeroArbitrator() public {
    vm.expectRevert(BountyBoard.ZeroAddress.selector);
    new BountyBoard(address(0), REVIEW_PERIOD, DISPUTE_TIMEOUT, CLAIM_GRACE);
  }

  function testRevertConstructorZeroReviewPeriod() public {
    vm.expectRevert(BountyBoard.InvalidDeadline.selector);
    new BountyBoard(arbitrator, 0, DISPUTE_TIMEOUT, CLAIM_GRACE);
  }

  function testRevertConstructorZeroDisputeTimeout() public {
    vm.expectRevert(BountyBoard.InvalidDeadline.selector);
    new BountyBoard(arbitrator, REVIEW_PERIOD, 0, CLAIM_GRACE);
  }

  function testRevertConstructorZeroClaimGrace() public {
    vm.expectRevert(BountyBoard.InvalidDeadline.selector);
    new BountyBoard(arbitrator, REVIEW_PERIOD, DISPUTE_TIMEOUT, 0);
  }

  // -------------------- createBounty --------------------

  function testCreateBountyWithEth() public {
    uint256 id = _createEthBounty();
    BountyBoard.Bounty memory bounty = board.getBounty(id);
    assertEq(bounty.poster, poster);
    assertEq(bounty.amount, REWARD);
    assertEq(uint256(bounty.status), uint256(BountyBoard.Status.Open));
    assertFalse(bounty.requiresApproval);
    assertEq(address(board).balance, REWARD);
  }

  function testRevertCreateBountyZeroAmount() public {
    vm.prank(poster);
    vm.expectRevert(BountyBoard.ZeroAmount.selector);
    board.createBounty{ value: 0 }(address(0), 0, block.timestamp + 1 days, URI);
  }

  function testRevertCreateBountyPastDeadline() public {
    vm.prank(poster);
    vm.expectRevert(BountyBoard.InvalidDeadline.selector);
    board.createBounty{ value: REWARD }(address(0), REWARD, block.timestamp, URI);
  }

  function testRevertCreateBountyEthMismatch() public {
    vm.prank(poster);
    vm.expectRevert(BountyBoard.IncorrectEthValue.selector);
    board.createBounty{ value: REWARD - 1 }(address(0), REWARD, block.timestamp + 1 days, URI);
  }

  function testRevertCreateBountyUnexpectedEthForToken() public {
    MockERC20 token = new MockERC20();
    token.mint(poster, REWARD);
    vm.prank(poster);
    token.approve(address(board), REWARD);

    vm.prank(poster);
    vm.expectRevert(BountyBoard.UnexpectedEth.selector);
    board.createBounty{ value: 1 }(address(token), REWARD, block.timestamp + 1 days, URI);
  }

  function testCreateBountyWithStandardErc20() public {
    MockERC20 token = new MockERC20();
    token.mint(poster, REWARD);
    vm.prank(poster);
    token.approve(address(board), REWARD);

    vm.prank(poster);
    uint256 id = board.createBounty(address(token), REWARD, block.timestamp + 1 days, URI);
    assertEq(token.balanceOf(address(board)), REWARD);

    BountyBoard.Bounty memory bounty = board.getBounty(id);
    assertEq(bounty.token, address(token));
  }

  function testCreateBountyWithUsdtLikeToken() public {
    NoReturnERC20 token = new NoReturnERC20();
    token.mint(poster, REWARD);
    vm.prank(poster);
    token.approve(address(board), REWARD);

    vm.prank(poster);
    board.createBounty(address(token), REWARD, block.timestamp + 1 days, URI);
    assertEq(token.balanceOf(address(board)), REWARD);
  }

  function testRevertCreateBountyReturnsFalseToken() public {
    ReturnsFalseERC20 token = new ReturnsFalseERC20();
    token.mint(poster, REWARD);
    vm.prank(poster);
    token.approve(address(board), REWARD);

    vm.prank(poster);
    vm.expectRevert(BountyBoard.TransferFailed.selector);
    board.createBounty(address(token), REWARD, block.timestamp + 1 days, URI);
  }

  function testRevertCreateBountyFeeOnTransfer() public {
    FeeOnTransferERC20 token = new FeeOnTransferERC20();
    token.mint(poster, REWARD);
    vm.prank(poster);
    token.approve(address(board), REWARD);

    vm.prank(poster);
    vm.expectRevert(BountyBoard.FeeOnTransferUnsupported.selector);
    board.createBounty(address(token), REWARD, block.timestamp + 1 days, URI);
  }

  function testRevertCreateBountyReentrancy() public {
    ReentrantERC20 token = new ReentrantERC20();
    token.mint(poster, REWARD * 2);
    vm.prank(poster);
    token.approve(address(board), REWARD * 2);

    // First bounty (normal) so we have id 0 to attack.
    vm.prank(poster);
    uint256 id = board.createBounty(address(token), REWARD, block.timestamp + 1 days, URI);

    // Arm the token to re-enter cancelOpen(id) during the next transferFrom.
    token.arm(address(board), id);
    vm.prank(poster);
    vm.expectRevert(BountyBoard.Reentrancy.selector);
    board.createBounty(address(token), REWARD, block.timestamp + 1 days, URI);
  }

  // -------------------- claimBounty --------------------

  function testRevertClaimAfterDeadline() public {
    uint256 id = _createEthBounty();
    vm.warp(block.timestamp + 8 days);
    vm.prank(hunter);
    vm.expectRevert(BountyBoard.DeadlinePassed.selector);
    board.claimBounty(id);
  }

  function testRevertPosterCannotClaim() public {
    uint256 id = _createEthBounty();
    vm.prank(poster);
    vm.expectRevert(BountyBoard.PosterCannotClaim.selector);
    board.claimBounty(id);
  }

  function testRevertClaimTwice() public {
    uint256 id = _createEthBounty();
    vm.prank(hunter);
    board.claimBounty(id);
    vm.prank(otherHunter);
    vm.expectRevert(BountyBoard.InvalidStatus.selector);
    board.claimBounty(id);
  }

  function testRevertClaimUnknown() public {
    vm.prank(hunter);
    vm.expectRevert(BountyBoard.BountyNotFound.selector);
    board.claimBounty(42);
  }

  // -------------------- approval-required claiming --------------------

  function testApprovalRequiredBountyBlocksPublicClaim() public {
    uint256 id = _createApprovalRequiredBounty();

    vm.prank(hunter);
    vm.expectRevert(BountyBoard.ClaimRequiresApproval.selector);
    board.claimBounty(id);
  }

  function testPosterCanAcceptApplicant() public {
    uint256 id = _createApprovalRequiredBounty();

    vm.prank(hunter);
    board.applyToBounty(id);
    assertTrue(board.hasApplied(id, hunter));

    vm.prank(poster);
    board.acceptHunter(id, hunter);

    BountyBoard.Bounty memory bounty = board.getBounty(id);
    assertEq(bounty.hunter, hunter);
    assertEq(uint256(bounty.status), uint256(BountyBoard.Status.Claimed));
    assertTrue(bounty.requiresApproval);
    assertFalse(board.hasApplied(id, hunter)); // cleared on acceptance
  }

  function testRevertApplyToPublicClaimBounty() public {
    uint256 id = _createEthBounty();
    vm.prank(hunter);
    vm.expectRevert(BountyBoard.ApprovalNotRequired.selector);
    board.applyToBounty(id);
  }

  function testRevertAcceptWithoutApplication() public {
    uint256 id = _createApprovalRequiredBounty();
    vm.prank(poster);
    vm.expectRevert(BountyBoard.ApplicationNotFound.selector);
    board.acceptHunter(id, hunter);
  }

  function testRevertAcceptOnPublicClaimBounty() public {
    uint256 id = _createEthBounty();
    vm.prank(poster);
    vm.expectRevert(BountyBoard.ApprovalNotRequired.selector);
    board.acceptHunter(id, hunter);
  }

  // -------------------- submitWork --------------------

  function testRevertSubmitNotHunter() public {
    uint256 id = _createEthBounty();
    vm.prank(hunter);
    board.claimBounty(id);
    vm.prank(otherHunter);
    vm.expectRevert(BountyBoard.NotHunter.selector);
    board.submitWork(id, keccak256("x"));
  }

  function testRevertSubmitZeroHash() public {
    uint256 id = _createEthBounty();
    vm.prank(hunter);
    board.claimBounty(id);
    vm.prank(hunter);
    vm.expectRevert(BountyBoard.InvalidSubmissionHash.selector);
    board.submitWork(id, bytes32(0));
  }

  function testRevertSubmitAfterDeadline() public {
    uint256 id = _createEthBounty();
    vm.prank(hunter);
    board.claimBounty(id);
    vm.warp(block.timestamp + 8 days);
    vm.prank(hunter);
    vm.expectRevert(BountyBoard.DeadlinePassed.selector);
    board.submitWork(id, keccak256("x"));
  }

  // -------------------- approveSubmission --------------------

  function testClaimSubmitApprovePaysHunter() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    uint256 beforeBalance = hunter.balance;
    vm.prank(poster);
    board.approveSubmission(id);

    BountyBoard.Bounty memory bounty = board.getBounty(id);
    assertEq(uint256(bounty.status), uint256(BountyBoard.Status.Paid));
    assertEq(hunter.balance, beforeBalance + REWARD);
  }

  function testRevertApproveNotPoster() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.prank(stranger);
    vm.expectRevert(BountyBoard.NotPoster.selector);
    board.approveSubmission(id);
  }

  function testRevertApproveWrongStatus() public {
    uint256 id = _createEthBounty();
    vm.prank(poster);
    vm.expectRevert(BountyBoard.InvalidStatus.selector);
    board.approveSubmission(id);
  }

  // -------------------- raiseDispute --------------------

  function testEitherPartyCanDispute() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.prank(hunter);
    board.raiseDispute(id);
    BountyBoard.Bounty memory b = board.getBounty(id);
    assertEq(uint256(b.status), uint256(BountyBoard.Status.Disputed));
  }

  function testRevertDisputeNonParty() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.prank(stranger);
    vm.expectRevert(BountyBoard.NotParty.selector);
    board.raiseDispute(id);
  }

  function testRevertDisputeAfterReviewDeadline() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.warp(block.timestamp + REVIEW_PERIOD + 1);
    vm.prank(poster);
    vm.expectRevert(BountyBoard.DeadlinePassed.selector);
    board.raiseDispute(id);
  }

  // -------------------- resolveDispute --------------------

  function testArbitratorCanResolveDisputeToPoster() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.prank(hunter);
    board.raiseDispute(id);
    vm.prank(arbitrator);
    board.resolveDispute(id, poster);

    BountyBoard.Bounty memory bounty = board.getBounty(id);
    assertEq(uint256(bounty.status), uint256(BountyBoard.Status.Resolved));
    assertEq(poster.balance, 10 ether);
  }

  function testRevertResolveNotArbitrator() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.prank(poster);
    board.raiseDispute(id);
    vm.prank(stranger);
    vm.expectRevert(BountyBoard.NotArbitrator.selector);
    board.resolveDispute(id, hunter);
  }

  function testRevertResolveInvalidWinner() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.prank(poster);
    board.raiseDispute(id);
    vm.prank(arbitrator);
    vm.expectRevert(BountyBoard.InvalidWinner.selector);
    board.resolveDispute(id, stranger);
  }

  // -------------------- resolveDisputeTimeout (symmetric) --------------------

  // Poster contests the work; arbitrator never resolves. The non-initiator (hunter) is paid.
  function testPosterDisputeTimeoutPaysHunter() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.prank(poster);
    board.raiseDispute(id);
    vm.warp(block.timestamp + DISPUTE_TIMEOUT + 1);
    uint256 before = hunter.balance;
    // Either party may trigger; here the hunter does.
    vm.prank(hunter);
    board.resolveDisputeTimeout(id);

    BountyBoard.Bounty memory bounty = board.getBounty(id);
    assertEq(uint256(bounty.status), uint256(BountyBoard.Status.Resolved));
    assertEq(hunter.balance, before + REWARD);
  }

  // Hunter is the initiator; on timeout the non-initiator (poster) is refunded.
  function testHunterDisputeTimeoutRefundsPoster() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.prank(hunter);
    board.raiseDispute(id);
    vm.warp(block.timestamp + DISPUTE_TIMEOUT + 1);
    uint256 before = poster.balance;
    // The poster triggers the timeout fallback.
    vm.prank(poster);
    board.resolveDisputeTimeout(id);

    BountyBoard.Bounty memory bounty = board.getBounty(id);
    assertEq(uint256(bounty.status), uint256(BountyBoard.Status.Resolved));
    assertEq(poster.balance, before + REWARD);
  }

  function testRevertResolveDisputeTimeoutBeforeExpiry() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.prank(hunter);
    board.raiseDispute(id);
    vm.prank(hunter);
    vm.expectRevert(BountyBoard.DeadlineNotReached.selector);
    board.resolveDisputeTimeout(id);
  }

  function testRevertResolveDisputeTimeoutNonParty() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.prank(hunter);
    board.raiseDispute(id);
    vm.warp(block.timestamp + DISPUTE_TIMEOUT + 1);
    vm.prank(stranger);
    vm.expectRevert(BountyBoard.NotParty.selector);
    board.resolveDisputeTimeout(id);
  }

  function testRevertResolveDisputeTimeoutWrongStatus() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.prank(poster);
    board.approveSubmission(id);
    vm.warp(block.timestamp + DISPUTE_TIMEOUT + 1);
    vm.prank(hunter);
    vm.expectRevert(BountyBoard.InvalidStatus.selector);
    board.resolveDisputeTimeout(id);
  }

  // -------------------- reclaimExpired / cancelOpen --------------------

  function testPosterCanReclaimExpiredBounty() public {
    uint256 id = _createEthBounty();
    vm.prank(hunter);
    board.claimBounty(id);
    vm.warp(block.timestamp + 8 days);
    vm.prank(poster);
    board.reclaimExpired(id);

    BountyBoard.Bounty memory bounty = board.getBounty(id);
    assertEq(uint256(bounty.status), uint256(BountyBoard.Status.Refunded));
    assertEq(poster.balance, 10 ether);
  }

  function testRevertReclaimBeforeDeadline() public {
    uint256 id = _createEthBounty();
    vm.prank(poster);
    vm.expectRevert(BountyBoard.DeadlineNotReached.selector);
    board.reclaimExpired(id);
  }

  function testCancelOpenRefundsPoster() public {
    uint256 id = _createEthBounty();
    uint256 before = poster.balance;
    vm.prank(poster);
    board.cancelOpen(id);

    BountyBoard.Bounty memory bounty = board.getBounty(id);
    assertEq(uint256(bounty.status), uint256(BountyBoard.Status.Refunded));
    assertEq(poster.balance, before + REWARD);
  }

  function testRevertCancelOpenAfterClaim() public {
    uint256 id = _createEthBounty();
    vm.prank(hunter);
    board.claimBounty(id);
    vm.prank(poster);
    vm.expectRevert(BountyBoard.InvalidStatus.selector);
    board.cancelOpen(id);
  }

  function testRevertCancelOpenNotPoster() public {
    uint256 id = _createEthBounty();
    vm.prank(stranger);
    vm.expectRevert(BountyBoard.NotPoster.selector);
    board.cancelOpen(id);
  }

  // -------------------- forceClaim --------------------

  function testHunterCanForceClaimAfterReviewDeadline() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.warp(block.timestamp + REVIEW_PERIOD + 1);
    vm.prank(hunter);
    board.forceClaim(id);

    BountyBoard.Bounty memory bounty = board.getBounty(id);
    assertEq(uint256(bounty.status), uint256(BountyBoard.Status.Paid));
    assertEq(hunter.balance, 1 ether + REWARD);
  }

  function testRevertForceClaimTooEarly() public {
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.prank(hunter);
    vm.expectRevert(BountyBoard.DeadlineNotReached.selector);
    board.forceClaim(id);
  }

  // -------------------- Arbitrator rotation --------------------

  function testArbitratorTransferTwoStep() public {
    address newArb = address(0xFEED);

    vm.prank(arbitrator);
    board.transferArbitrator(newArb);
    assertEq(board.pendingArbitrator(), newArb);
    assertEq(board.arbitrator(), arbitrator);

    vm.prank(newArb);
    board.acceptArbitrator();
    assertEq(board.arbitrator(), newArb);
    assertEq(board.pendingArbitrator(), address(0));
  }

  function testRevertTransferArbitratorNotArbitrator() public {
    vm.prank(stranger);
    vm.expectRevert(BountyBoard.NotOwnerOrArbitrator.selector);
    board.transferArbitrator(stranger);
  }

  function testOwnerCanTransferArbitrator() public {
    address newArb = address(0xFEED);

    board.transferArbitrator(newArb);
    vm.prank(newArb);
    board.acceptArbitrator();

    assertEq(board.arbitrator(), newArb);
  }

  function testOwnershipTransferTwoStep() public {
    board.transferOwnership(newOwner);
    assertEq(board.pendingOwner(), newOwner);
    assertEq(board.owner(), address(this));

    vm.prank(newOwner);
    board.acceptOwnership();
    assertEq(board.owner(), newOwner);
    assertEq(board.pendingOwner(), address(0));
  }

  function testRevertTransferOwnershipNotOwner() public {
    vm.prank(stranger);
    vm.expectRevert(BountyBoard.NotOwner.selector);
    board.transferOwnership(newOwner);
  }

  function testRevertAcceptOwnershipNotPending() public {
    board.transferOwnership(newOwner);
    vm.prank(stranger);
    vm.expectRevert(BountyBoard.NotPendingOwner.selector);
    board.acceptOwnership();
  }

  function testRevertAcceptNotPending() public {
    vm.prank(arbitrator);
    board.transferArbitrator(address(0xFEED));

    vm.prank(stranger);
    vm.expectRevert(BountyBoard.NotPendingArbitrator.selector);
    board.acceptArbitrator();
  }

  function testRevertTransferToZero() public {
    vm.prank(arbitrator);
    vm.expectRevert(BountyBoard.ZeroAddress.selector);
    board.transferArbitrator(address(0));
  }

  // -------------------- Pay failure (reverting receiver) --------------------

  function testReclaimToRevertingReceiverFails() public {
    RevertingReceiver receiver = new RevertingReceiver();
    vm.deal(address(receiver), 10 ether);

    vm.prank(address(receiver));
    uint256 id = board.createBounty{ value: REWARD }(
      address(0),
      REWARD,
      block.timestamp + 1 days,
      URI
    );

    vm.warp(block.timestamp + 2 days);
    vm.prank(address(receiver));
    vm.expectRevert(BountyBoard.TransferFailed.selector);
    board.reclaimExpired(id);
  }

  // -------------------- revokeStaleClaim (anti-griefing) --------------------

  function testPosterCanRevokeStaleClaim() public {
    uint256 id = _createEthBounty();
    vm.prank(hunter);
    board.claimBounty(id);

    vm.warp(block.timestamp + CLAIM_GRACE + 1);
    vm.prank(poster);
    board.revokeStaleClaim(id);

    BountyBoard.Bounty memory bounty = board.getBounty(id);
    assertEq(uint256(bounty.status), uint256(BountyBoard.Status.Open));
    assertEq(bounty.hunter, address(0));
    assertEq(address(board).balance, REWARD); // funds stay escrowed

    // A different hunter can now claim the reopened bounty.
    vm.prank(otherHunter);
    board.claimBounty(id);
    assertEq(board.getBounty(id).hunter, otherHunter);
  }

  function testRevertRevokeStaleClaimTooEarly() public {
    uint256 id = _createEthBounty();
    vm.prank(hunter);
    board.claimBounty(id);

    vm.prank(poster);
    vm.expectRevert(BountyBoard.DeadlineNotReached.selector);
    board.revokeStaleClaim(id);
  }

  function testRevertRevokeStaleClaimNotPoster() public {
    uint256 id = _createEthBounty();
    vm.prank(hunter);
    board.claimBounty(id);
    vm.warp(block.timestamp + CLAIM_GRACE + 1);

    vm.prank(stranger);
    vm.expectRevert(BountyBoard.NotPoster.selector);
    board.revokeStaleClaim(id);
  }

  function testRevertRevokeStaleClaimWrongStatus() public {
    uint256 id = _createEthBounty(); // still Open, never claimed
    vm.warp(block.timestamp + CLAIM_GRACE + 1);
    vm.prank(poster);
    vm.expectRevert(BountyBoard.InvalidStatus.selector);
    board.revokeStaleClaim(id);
  }

  // -------------------- Protocol fee --------------------

  function testSetFeeOnlyOwner() public {
    vm.prank(stranger);
    vm.expectRevert(BountyBoard.NotOwner.selector);
    board.setFee(500, feeRecipient);
  }

  function testRevertSetFeeTooHigh() public {
    vm.expectRevert(BountyBoard.FeeTooHigh.selector);
    board.setFee(board.MAX_FEE_BPS() + 1, feeRecipient);
  }

  function testRevertSetFeeZeroRecipient() public {
    vm.expectRevert(BountyBoard.ZeroAddress.selector);
    board.setFee(100, address(0));
  }

  function testApproveSplitsFeeToRecipient() public {
    board.setFee(500, feeRecipient); // 5%
    uint256 id = _createClaimedAndSubmittedBounty();

    uint256 hunterBefore = hunter.balance;
    vm.prank(poster);
    board.approveSubmission(id);

    uint256 fee = (REWARD * 500) / 10_000;
    assertEq(feeRecipient.balance, fee);
    assertEq(hunter.balance, hunterBefore + REWARD - fee);
    assertEq(address(board).balance, 0);
  }

  function testForceClaimAppliesFee() public {
    board.setFee(250, feeRecipient); // 2.5%
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.warp(block.timestamp + REVIEW_PERIOD + 1);

    uint256 hunterBefore = hunter.balance;
    vm.prank(hunter);
    board.forceClaim(id);

    uint256 fee = (REWARD * 250) / 10_000;
    assertEq(feeRecipient.balance, fee);
    assertEq(hunter.balance, hunterBefore + REWARD - fee);
  }

  function testDisputeRefundToPosterTakesNoFee() public {
    board.setFee(1000, feeRecipient); // 10%
    uint256 id = _createClaimedAndSubmittedBounty();
    vm.prank(poster);
    board.raiseDispute(id);

    vm.prank(arbitrator);
    board.resolveDispute(id, poster);

    assertEq(feeRecipient.balance, 0); // refunds are never fee-bearing
    assertEq(poster.balance, 10 ether);
  }

  // -------------------- updateMetadata --------------------

  function testPosterCanUpdateMetadataWhileOpen() public {
    uint256 id = _createEthBounty();
    vm.prank(poster);
    board.updateMetadata(id, "ipfs://updated");
    assertEq(board.getBounty(id).metadataURI, "ipfs://updated");
  }

  function testRevertUpdateMetadataNotPoster() public {
    uint256 id = _createEthBounty();
    vm.prank(stranger);
    vm.expectRevert(BountyBoard.NotPoster.selector);
    board.updateMetadata(id, "ipfs://x");
  }

  function testRevertUpdateMetadataAfterClaim() public {
    uint256 id = _createEthBounty();
    vm.prank(hunter);
    board.claimBounty(id);
    vm.prank(poster);
    vm.expectRevert(BountyBoard.InvalidStatus.selector);
    board.updateMetadata(id, "ipfs://x");
  }

  // -------------------- getBountiesPage --------------------

  function testGetBountiesPagePaginates() public {
    _createEthBounty();
    _createEthBounty();
    _createEthBounty();

    assertEq(board.getBountiesPage(0, 2).length, 2);
    assertEq(board.getBountiesPage(2, 5).length, 1); // clamped to remaining
    assertEq(board.getBountiesPage(5, 5).length, 0); // offset past end
    assertEq(board.getBountiesPage(0, 0).length, 0); // zero limit
  }

  // -------------------- Refund reason events --------------------

  function testCancelOpenEmitsCancelledReason() public {
    uint256 id = _createEthBounty();
    vm.expectEmit(true, true, false, true);
    emit BountyBoard.BountyRefunded(id, poster, REWARD, BountyBoard.RefundReason.Cancelled);
    vm.prank(poster);
    board.cancelOpen(id);
  }

  function testReclaimExpiredEmitsExpiredReason() public {
    uint256 id = _createEthBounty();
    vm.warp(block.timestamp + 8 days);
    vm.expectEmit(true, true, false, true);
    emit BountyBoard.BountyRefunded(id, poster, REWARD, BountyBoard.RefundReason.Expired);
    vm.prank(poster);
    board.reclaimExpired(id);
  }

  // -------------------- Fuzz --------------------

  function testFuzzCreateClaimApprovePaysHunter(uint96 amount, uint256 offset) public {
    amount = uint96(bound(amount, 1, 100 ether));
    uint256 deadline = block.timestamp + bound(offset, 1 hours, 365 days);

    address poster2 = address(0xBEEF1);
    vm.deal(poster2, uint256(amount));
    vm.prank(poster2);
    uint256 id = board.createBounty{ value: amount }(address(0), amount, deadline, URI);

    vm.prank(hunter);
    board.claimBounty(id);
    vm.prank(hunter);
    board.submitWork(id, keccak256("cid"));

    uint256 before = hunter.balance;
    vm.prank(poster2);
    board.approveSubmission(id);
    assertEq(hunter.balance, before + amount); // no fee configured
    assertEq(address(board).balance, 0);
  }

  function testFuzzFeeSplitConserved(uint16 bps, uint96 amount) public {
    bps = uint16(bound(bps, 0, board.MAX_FEE_BPS()));
    amount = uint96(bound(amount, 1, 100 ether));
    board.setFee(bps, feeRecipient);

    address poster2 = address(0xBEEF2);
    vm.deal(poster2, uint256(amount));
    vm.prank(poster2);
    uint256 id = board.createBounty{ value: amount }(
      address(0),
      amount,
      block.timestamp + 1 days,
      URI
    );
    vm.prank(hunter);
    board.claimBounty(id);
    vm.prank(hunter);
    board.submitWork(id, keccak256("cid"));

    uint256 hunterBefore = hunter.balance;
    vm.prank(poster2);
    board.approveSubmission(id);

    uint256 fee = feeRecipient.balance;
    uint256 paidToHunter = hunter.balance - hunterBefore;
    assertLe(fee, amount); // fee never exceeds escrow
    assertEq(fee + paidToHunter, amount); // escrow fully conserved
    assertEq(address(board).balance, 0);
  }

  // -------------------- Helpers --------------------

  function _createEthBounty() internal returns (uint256) {
    vm.prank(poster);
    return board.createBounty{ value: REWARD }(
      address(0),
      REWARD,
      block.timestamp + 7 days,
      URI
    );
  }

  function _createApprovalRequiredBounty() internal returns (uint256) {
    vm.prank(poster);
    return board.createBountyWithClaimApproval{ value: REWARD }(
      address(0),
      REWARD,
      block.timestamp + 7 days,
      URI
    );
  }

  function _createClaimedAndSubmittedBounty() internal returns (uint256 id) {
    id = _createEthBounty();
    vm.prank(hunter);
    board.claimBounty(id);
    vm.prank(hunter);
    board.submitWork(id, keccak256("submission-cid"));
  }
}
