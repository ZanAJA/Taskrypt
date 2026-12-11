// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20 {
  function transfer(address to, uint256 amount) external returns (bool);
  function transferFrom(address from, address to, uint256 amount) external returns (bool);
  function balanceOf(address account) external view returns (uint256);
}

/// @title BountyBoard
/// @notice Escrow for decentralized bounties. Posters lock a reward, a hunter
///         claims and submits work, and payout is settled by approval, review
///         timeout, or arbitrator-resolved dispute.
contract BountyBoard {
  enum Status {
    Open,
    Claimed,
    Submitted,
    Paid,
    Disputed,
    Resolved,
    Refunded
  }

  /// @notice Reason a bounty was refunded, surfaced to the indexer.
  enum RefundReason {
    Cancelled, // poster cancelled an unclaimed bounty
    Expired // submission deadline passed without delivery
  }

  struct Bounty {
    address poster;
    address hunter;
    address token;
    uint256 amount;
    uint256 submissionDeadline;
    uint256 reviewDeadline;
    uint256 claimedAt;
    uint256 disputeRaisedAt;
    address disputeRaisedBy;
    bytes32 submissionHash;
    Status status;
    string metadataURI;
    bool requiresApproval;
  }

  // --- Errors -------------------------------------------------------------

  error BountyNotFound();
  error InvalidStatus();
  error ZeroAmount();
  error IncorrectEthValue();
  error UnexpectedEth();
  error InvalidDeadline();
  error InvalidWinner();
  error NotPoster();
  error NotHunter();
  error NotArbitrator();
  error NotOwnerOrArbitrator();
  error NotOwner();
  error NotPendingOwner();
  error NotPendingArbitrator();
  error NotParty();
  error TransferFailed();
  error DeadlineNotReached();
  error DeadlinePassed();
  error PosterCannotClaim();
  error ClaimRequiresApproval();
  error ApprovalNotRequired();
  error ApplicationNotFound();
  error InvalidSubmissionHash();
  error FeeOnTransferUnsupported();
  error Reentrancy();
  error ZeroAddress();
  error FeeTooHigh();

  // --- Events -------------------------------------------------------------

  event BountyCreated(
    uint256 indexed id,
    address indexed poster,
    address indexed token,
    uint256 amount,
    uint256 submissionDeadline,
    string metadataURI,
    bool requiresApproval
  );
  event BountyClaimed(uint256 indexed id, address indexed hunter);
  event ClaimRevoked(uint256 indexed id, address indexed hunter);
  event WorkSubmitted(
    uint256 indexed id,
    address indexed hunter,
    bytes32 submissionHash,
    uint256 reviewDeadline
  );
  event BountyPaid(uint256 indexed id, address indexed hunter, uint256 amount);
  event DisputeRaised(uint256 indexed id, address indexed raisedBy);
  event DisputeResolved(uint256 indexed id, address indexed winner);
  event BountyRefunded(
    uint256 indexed id,
    address indexed poster,
    uint256 amount,
    RefundReason reason
  );
  event BountyApplicationSubmitted(uint256 indexed id, address indexed hunter);
  event BountyHunterAccepted(uint256 indexed id, address indexed hunter);
  event BountyClaimApprovalSet(uint256 indexed id, bool requiresApproval);
  event MetadataUpdated(uint256 indexed id, string metadataURI);
  event FeeUpdated(uint16 feeBps, address indexed feeRecipient);
  event FeeCollected(
    uint256 indexed id,
    address indexed token,
    address indexed recipient,
    uint256 amount
  );
  event OwnershipTransferStarted(address indexed from, address indexed to);
  event OwnershipTransferred(address indexed from, address indexed to);
  event ArbitratorTransferStarted(address indexed from, address indexed to);
  event ArbitratorTransferred(address indexed from, address indexed to);

  // --- Storage ------------------------------------------------------------

  /// @notice Hard cap on the protocol fee: 10%.
  uint16 public constant MAX_FEE_BPS = 1000;

  address public owner;
  address public pendingOwner;
  address public arbitrator;
  address public pendingArbitrator;

  /// @notice Time the poster has to review a submission before the hunter can force payment.
  uint256 public immutable reviewPeriod;
  /// @notice Time after a dispute is raised before the timeout fallback becomes available.
  uint256 public immutable disputeTimeout;
  /// @notice Time a claimed bounty can sit without a submission before the poster may reopen it.
  uint256 public immutable claimGracePeriod;

  /// @notice Protocol fee in basis points, taken only from hunter payouts.
  uint16 public feeBps;
  /// @notice Recipient of protocol fees. Required to be non-zero whenever feeBps > 0.
  address public feeRecipient;

  Bounty[] private bounties;
  mapping(uint256 => mapping(address => bool)) private applications;

  uint256 private _locked = 1;

  // --- Constructor --------------------------------------------------------

  /// @param initialArbitrator       Address allowed to resolve disputes.
  /// @param initialReviewPeriod     Review window after a submission (seconds).
  /// @param initialDisputeTimeout   Window before a stuck dispute can be force-settled (seconds).
  /// @param initialClaimGracePeriod Window a claimed-but-unsubmitted bounty can be reopened (seconds).
  constructor(
    address initialArbitrator,
    uint256 initialReviewPeriod,
    uint256 initialDisputeTimeout,
    uint256 initialClaimGracePeriod
  ) {
    if (initialArbitrator == address(0)) revert ZeroAddress();
    if (initialReviewPeriod == 0) revert InvalidDeadline();
    if (initialDisputeTimeout == 0) revert InvalidDeadline();
    if (initialClaimGracePeriod == 0) revert InvalidDeadline();

    arbitrator = initialArbitrator;
    owner = msg.sender;
    reviewPeriod = initialReviewPeriod;
    disputeTimeout = initialDisputeTimeout;
    claimGracePeriod = initialClaimGracePeriod;
  }

  // --- Modifiers ----------------------------------------------------------

  modifier nonReentrant() {
    if (_locked == 2) revert Reentrancy();
    _locked = 2;
    _;
    _locked = 1;
  }

  modifier bountyExists(uint256 id) {
    if (id >= bounties.length) revert BountyNotFound();
    _;
  }

  modifier onlyPoster(uint256 id) {
    if (msg.sender != bounties[id].poster) revert NotPoster();
    _;
  }

  modifier onlyHunter(uint256 id) {
    if (msg.sender != bounties[id].hunter) revert NotHunter();
    _;
  }

  modifier onlyArbitrator() {
    if (msg.sender != arbitrator) revert NotArbitrator();
    _;
  }

  modifier onlyOwner() {
    if (msg.sender != owner) revert NotOwner();
    _;
  }

  modifier onlyOwnerOrArbitrator() {
    if (msg.sender != owner && msg.sender != arbitrator) revert NotOwnerOrArbitrator();
    _;
  }

  modifier inStatus(uint256 id, Status expected) {
    if (bounties[id].status != expected) revert InvalidStatus();
    _;
  }

  // --- Views --------------------------------------------------------------

  /// @notice Total number of bounties ever created.
  function bountyCount() external view returns (uint256) {
    return bounties.length;
  }

  /// @notice Returns a single bounty by id.
  function getBounty(uint256 id) external view bountyExists(id) returns (Bounty memory) {
    return bounties[id];
  }

  /// @notice Paginated read of bounties for frontends/indexers.
  /// @param offset Starting index (0-based).
  /// @param limit  Maximum number of bounties to return.
  /// @return page  A contiguous slice of bounties starting at `offset` (empty if out of range).
  function getBountiesPage(
    uint256 offset,
    uint256 limit
  ) external view returns (Bounty[] memory page) {
    uint256 total = bounties.length;
    if (offset >= total || limit == 0) {
      return new Bounty[](0);
    }
    uint256 end = offset + limit;
    if (end > total) {
      end = total;
    }
    page = new Bounty[](end - offset);
    for (uint256 i = offset; i < end; i++) {
      page[i - offset] = bounties[i];
    }
  }

  /// @notice Whether `hunter` has a pending application on an approval-required bounty.
  function hasApplied(uint256 id, address hunter) external view bountyExists(id) returns (bool) {
    return applications[id][hunter];
  }

  // --- Lifecycle ----------------------------------------------------------

  /// @notice Create a publicly claimable bounty. Send `amount` of ETH for native
  ///         bounties, or pre-approve `amount` of `token` for ERC-20 bounties.
  function createBounty(
    address token,
    uint256 amount,
    uint256 submissionDeadline,
    string calldata metadataURI
  ) external payable nonReentrant returns (uint256 id) {
    return _createBounty(token, amount, submissionDeadline, metadataURI, false);
  }

  /// @notice Create a bounty that requires the poster to accept an applicant before work begins.
  function createBountyWithClaimApproval(
    address token,
    uint256 amount,
    uint256 submissionDeadline,
    string calldata metadataURI
  ) external payable nonReentrant returns (uint256 id) {
    return _createBounty(token, amount, submissionDeadline, metadataURI, true);
  }

  function _createBounty(
    address token,
    uint256 amount,
    uint256 submissionDeadline,
    string calldata metadataURI,
    bool requiresApproval
  ) private returns (uint256 id) {
    if (amount == 0) revert ZeroAmount();
    if (submissionDeadline <= block.timestamp) revert InvalidDeadline();

    if (token == address(0)) {
      if (msg.value != amount) revert IncorrectEthValue();
    } else {
      if (msg.value != 0) revert UnexpectedEth();
      uint256 balanceBefore = _balanceOf(token, address(this));
      _safeTransferFrom(token, msg.sender, address(this), amount);
      uint256 received = _balanceOf(token, address(this)) - balanceBefore;
      if (received != amount) revert FeeOnTransferUnsupported();
    }

    id = bounties.length;
    bounties.push(
      Bounty({
        poster: msg.sender,
        hunter: address(0),
        token: token,
        amount: amount,
        submissionDeadline: submissionDeadline,
        reviewDeadline: 0,
        claimedAt: 0,
        disputeRaisedAt: 0,
        disputeRaisedBy: address(0),
        submissionHash: bytes32(0),
        status: Status.Open,
        metadataURI: metadataURI,
        requiresApproval: requiresApproval
      })
    );

    emit BountyCreated(
      id,
      msg.sender,
      token,
      amount,
      submissionDeadline,
      metadataURI,
      requiresApproval
    );
    if (requiresApproval) {
      emit BountyClaimApprovalSet(id, true);
    }
  }

  /// @notice Update the off-chain metadata URI. Only the poster, and only while the bounty is Open.
  function updateMetadata(
    uint256 id,
    string calldata metadataURI
  ) external bountyExists(id) onlyPoster(id) inStatus(id, Status.Open) {
    bounties[id].metadataURI = metadataURI;
    emit MetadataUpdated(id, metadataURI);
  }

  /// @notice Claim an open, publicly claimable bounty before its submission deadline.
  function claimBounty(uint256 id) external bountyExists(id) inStatus(id, Status.Open) {
    Bounty storage bounty = bounties[id];
    if (block.timestamp > bounty.submissionDeadline) revert DeadlinePassed();
    if (msg.sender == bounty.poster) revert PosterCannotClaim();
    if (bounty.requiresApproval) revert ClaimRequiresApproval();

    _acceptHunter(id, bounty, msg.sender);
  }

  /// @notice Apply to an approval-required bounty so the poster can accept you.
  function applyToBounty(uint256 id) external bountyExists(id) inStatus(id, Status.Open) {
    Bounty storage bounty = bounties[id];
    if (!bounty.requiresApproval) revert ApprovalNotRequired();
    if (block.timestamp > bounty.submissionDeadline) revert DeadlinePassed();
    if (msg.sender == bounty.poster) revert PosterCannotClaim();

    applications[id][msg.sender] = true;

    emit BountyApplicationSubmitted(id, msg.sender);
  }

  /// @notice Poster accepts an applicant on an approval-required bounty.
  function acceptHunter(
    uint256 id,
    address hunter
  ) external bountyExists(id) onlyPoster(id) inStatus(id, Status.Open) {
    Bounty storage bounty = bounties[id];
    if (!bounty.requiresApproval) revert ApprovalNotRequired();
    if (block.timestamp > bounty.submissionDeadline) revert DeadlinePassed();
    if (!applications[id][hunter]) revert ApplicationNotFound();

    applications[id][hunter] = false; // accepted applicant no longer counts as pending
    _acceptHunter(id, bounty, hunter);
    emit BountyHunterAccepted(id, hunter);
  }

  /// @notice Hunter submits work, opening the poster's review window.
  function submitWork(
    uint256 id,
    bytes32 submissionHash
  ) external bountyExists(id) onlyHunter(id) inStatus(id, Status.Claimed) {
    Bounty storage bounty = bounties[id];
    if (block.timestamp > bounty.submissionDeadline) revert DeadlinePassed();
    if (submissionHash == bytes32(0)) revert InvalidSubmissionHash();

    bounty.submissionHash = submissionHash;
    bounty.reviewDeadline = block.timestamp + reviewPeriod;
    bounty.status = Status.Submitted;

    emit WorkSubmitted(id, msg.sender, submissionHash, bounty.reviewDeadline);
  }

  /// @notice Poster approves a submission and pays the hunter (net of any protocol fee).
  /// @dev    Intentionally has no deadline bound: a poster may approve at any time while Submitted.
  function approveSubmission(
    uint256 id
  ) external bountyExists(id) onlyPoster(id) inStatus(id, Status.Submitted) nonReentrant {
    Bounty storage bounty = bounties[id];
    bounty.status = Status.Paid;

    _settle(id, bounty.token, bounty.hunter, bounty.amount);

    emit BountyPaid(id, bounty.hunter, bounty.amount);
  }

  /// @notice Poster or hunter escalates a submission to the arbitrator within the review window.
  function raiseDispute(uint256 id) external bountyExists(id) inStatus(id, Status.Submitted) {
    Bounty storage bounty = bounties[id];
    if (msg.sender != bounty.poster && msg.sender != bounty.hunter) revert NotParty();
    if (block.timestamp > bounty.reviewDeadline) revert DeadlinePassed();

    bounty.status = Status.Disputed;
    bounty.disputeRaisedAt = block.timestamp;
    bounty.disputeRaisedBy = msg.sender;

    emit DisputeRaised(id, msg.sender);
  }


  /// @notice Arbitrator resolves a dispute, paying the poster (refund) or the hunter (with fee).
  function resolveDispute(
    uint256 id,
    address winner
  ) external bountyExists(id) onlyArbitrator inStatus(id, Status.Disputed) nonReentrant {
    Bounty storage bounty = bounties[id];
    if (winner != bounty.poster && winner != bounty.hunter) revert InvalidWinner();

    bounty.status = Status.Resolved;

    if (winner == bounty.hunter) {
      _settle(id, bounty.token, winner, bounty.amount);
    } else {
      _pay(bounty.token, winner, bounty.amount);
    }

    emit DisputeResolved(id, winner);
  }

  /// @notice Fallback when the arbitrator never resolves a dispute. Callable by either party
  ///         after `disputeTimeout`. Funds go to the party that did NOT raise the dispute, so the
  ///         initiator bears the risk of arbitrator absence and frivolous escalation is discouraged.
  ///         A hunter payout is fee-bearing; a poster refund is not.
  function resolveDisputeTimeout(
    uint256 id
  ) external bountyExists(id) inStatus(id, Status.Disputed) nonReentrant {
    Bounty storage bounty = bounties[id];
    if (msg.sender != bounty.poster && msg.sender != bounty.hunter) revert NotParty();
    if (block.timestamp <= bounty.disputeRaisedAt + disputeTimeout) revert DeadlineNotReached();

    address beneficiary = bounty.disputeRaisedBy == bounty.poster ? bounty.hunter : bounty.poster;
    bounty.status = Status.Resolved;

    if (beneficiary == bounty.hunter) {
      _settle(id, bounty.token, beneficiary, bounty.amount);
    } else {
      _pay(bounty.token, beneficiary, bounty.amount);
    }

    emit DisputeResolved(id, beneficiary);
  }

  /// @notice Poster cancels a bounty that no hunter has claimed yet and is refunded in full.
  function cancelOpen(
    uint256 id
  ) external bountyExists(id) onlyPoster(id) inStatus(id, Status.Open) nonReentrant {
    Bounty storage bounty = bounties[id];
    bounty.status = Status.Refunded;

    _pay(bounty.token, bounty.poster, bounty.amount);

    emit BountyRefunded(id, bounty.poster, bounty.amount, RefundReason.Cancelled);
  }

  /// @notice Poster reopens a claimed bounty whose hunter never submitted within `claimGracePeriod`.
  ///         The reward stays escrowed and the bounty returns to Open for another hunter.
  function revokeStaleClaim(
    uint256 id
  ) external bountyExists(id) onlyPoster(id) inStatus(id, Status.Claimed) {
    Bounty storage bounty = bounties[id];
    if (block.timestamp <= bounty.claimedAt + claimGracePeriod) revert DeadlineNotReached();

    address previousHunter = bounty.hunter;
    bounty.hunter = address(0);
    bounty.claimedAt = 0;
    bounty.status = Status.Open;

    emit ClaimRevoked(id, previousHunter);
  }

  /// @notice Poster reclaims escrow on an Open or Claimed bounty whose submission deadline passed.
  function reclaimExpired(uint256 id) external bountyExists(id) onlyPoster(id) nonReentrant {
    Bounty storage bounty = bounties[id];

    if (bounty.status != Status.Open && bounty.status != Status.Claimed) revert InvalidStatus();
    if (block.timestamp <= bounty.submissionDeadline) revert DeadlineNotReached();

    bounty.status = Status.Refunded;

    _pay(bounty.token, bounty.poster, bounty.amount);

    emit BountyRefunded(id, bounty.poster, bounty.amount, RefundReason.Expired);
  }

  /// @notice Hunter forces payment if the poster neither approved nor disputed before `reviewDeadline`.
  function forceClaim(
    uint256 id
  ) external bountyExists(id) onlyHunter(id) inStatus(id, Status.Submitted) nonReentrant {
    Bounty storage bounty = bounties[id];
    if (block.timestamp <= bounty.reviewDeadline) revert DeadlineNotReached();

    bounty.status = Status.Paid;

    _settle(id, bounty.token, bounty.hunter, bounty.amount);

    emit BountyPaid(id, bounty.hunter, bounty.amount);
  }

  // --- Fee administration -------------------------------------------------

  /// @notice Owner sets the protocol fee (basis points, max `MAX_FEE_BPS`) and its recipient.
  ///         A non-zero fee requires a non-zero recipient. Only affects future payouts.
  function setFee(uint16 newFeeBps, address newFeeRecipient) external onlyOwner {
    if (newFeeBps > MAX_FEE_BPS) revert FeeTooHigh();
    if (newFeeBps > 0 && newFeeRecipient == address(0)) revert ZeroAddress();

    feeBps = newFeeBps;
    feeRecipient = newFeeRecipient;

    emit FeeUpdated(newFeeBps, newFeeRecipient);
  }

  // --- Ownership & arbitrator rotation (two-step) ------------------------

  /// @notice Begin transferring contract ownership (recipient must accept).
  function transferOwnership(address newOwner) external onlyOwner {
    if (newOwner == address(0)) revert ZeroAddress();
    pendingOwner = newOwner;
    emit OwnershipTransferStarted(owner, newOwner);
  }

  /// @notice Complete an ownership transfer.
  function acceptOwnership() external {
    if (msg.sender != pendingOwner) revert NotPendingOwner();
    address previous = owner;
    owner = msg.sender;
    pendingOwner = address(0);
    emit OwnershipTransferred(previous, msg.sender);
  }

  /// @notice Begin rotating the arbitrator (recipient must accept).
  function transferArbitrator(address newArbitrator) external onlyOwnerOrArbitrator {
    if (newArbitrator == address(0)) revert ZeroAddress();
    pendingArbitrator = newArbitrator;
    emit ArbitratorTransferStarted(arbitrator, newArbitrator);
  }

  /// @notice Complete an arbitrator rotation.
  function acceptArbitrator() external {
    if (msg.sender != pendingArbitrator) revert NotPendingArbitrator();
    address previous = arbitrator;
    arbitrator = msg.sender;
    pendingArbitrator = address(0);
    emit ArbitratorTransferred(previous, msg.sender);
  }

  // --- Internal helpers ---------------------------------------------------

  function _acceptHunter(uint256 id, Bounty storage bounty, address hunter) private {
    bounty.hunter = hunter;
    bounty.claimedAt = block.timestamp;
    bounty.status = Status.Claimed;

    emit BountyClaimed(id, hunter);
  }

  /// @dev Pays a winning hunter, skimming the protocol fee (if any) to `feeRecipient` first.
  ///      `amount` is the gross escrow; the hunter receives `amount - fee`.
  function _settle(uint256 id, address token, address to, uint256 amount) private {
    uint256 fee = (amount * feeBps) / 10_000;
    if (fee > 0) {
      _pay(token, feeRecipient, fee);
      emit FeeCollected(id, token, feeRecipient, fee);
    }
    _pay(token, to, amount - fee);
  }

  function _balanceOf(address token, address account) private view returns (uint256) {
    (bool success, bytes memory data) = token.staticcall(
      abi.encodeWithSelector(IERC20.balanceOf.selector, account)
    );
    if (!success || data.length < 32) revert TransferFailed();
    return abi.decode(data, (uint256));
  }

  function _safeTransfer(address token, address to, uint256 amount) private {
    (bool success, bytes memory data) = token.call(
      abi.encodeWithSelector(IERC20.transfer.selector, to, amount)
    );
    if (!success) revert TransferFailed();
    if (data.length > 0 && !abi.decode(data, (bool))) revert TransferFailed();
  }

  function _safeTransferFrom(address token, address from, address to, uint256 amount) private {
    (bool success, bytes memory data) = token.call(
      abi.encodeWithSelector(IERC20.transferFrom.selector, from, to, amount)
    );
    if (!success) revert TransferFailed();
    if (data.length > 0 && !abi.decode(data, (bool))) revert TransferFailed();
  }

  function _pay(address token, address to, uint256 amount) private {
    if (amount == 0) return;
    if (token == address(0)) {
      (bool ok, ) = payable(to).call{ value: amount }("");
      if (!ok) revert TransferFailed();
      return;
    }
    _safeTransfer(token, to, amount);
  }
}
