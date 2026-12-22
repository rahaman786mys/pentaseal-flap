// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {LauncherFactoryBase} from "./flap/LauncherFactoryBase.sol";
import {LauncherDataSchema, FieldDescriptor} from "./flap/IVaultSchemas.sol";
import {LibClone} from "solady/utils/LibClone.sol";
import {UpgradeableBeacon} from "solady/utils/UpgradeableBeacon.sol";
import {PentasealLauncher, LaunchConfig} from "./PentasealLauncher.sol";

/// @title PentasealFactory
/// @notice Flap Pool Launch Launcher factory (`lf-v1`) for Pentaseal sealed-bid allocation launches.
///         One beacon proxy Launcher per `Portal.newLauncher` call. The factory embeds no Launcher creation
///         code; the implementation is deployed separately and referenced by the beacon.
///         `upgradeVaultImplementation` is guardian-only and retargets the beacon (Flap audit/guardian path).
contract PentasealFactory is LauncherFactoryBase {
    address public immutable hub;
    address public immutable guardian;
    address public immutable implementation;
    address public immutable beacon;

    event PentasealLauncherCreated(
        address indexed factory, address indexed launcher, address indexed creator, bytes32 launchSalt
    );
    event PentasealImplementationUpgraded(address implementation);

    error ZeroAddress();

    constructor(address implementation_, address hub_, address guardian_) {
        if (implementation_ == address(0) || hub_ == address(0) || guardian_ == address(0)) revert ZeroAddress();
        implementation = implementation_;
        hub = hub_;
        guardian = guardian_;
        beacon = address(new UpgradeableBeacon(address(this), implementation_));
    }

    function _getHub() internal view override returns (address) {
        return hub;
    }

    function _getGuardian() internal view override returns (address) {
        return guardian;
    }

    /// @inheritdoc LauncherFactoryBase
    /// @dev `msg.value` is the Portal salt-lock fee forwarded to the Launcher, which calls Portal.lockSalt itself.
    function _newLauncher(address creator, bytes calldata data) internal override returns (address launcher) {
        LaunchConfig memory c = abi.decode(data, (LaunchConfig));
        launcher = LibClone.deployDeterministicERC1967BeaconProxy(beacon, c.salt);
        PentasealLauncher(payable(launcher)).initialize{value: msg.value}(hub, creator, c);
        emit PentasealLauncherCreated(address(this), launcher, creator, c.salt);
    }

    /// @inheritdoc LauncherFactoryBase
    function upgradeVaultImplementation(address newImplementation) external override onlyGuardian {
        if (newImplementation == address(0)) revert ZeroAddress();
        UpgradeableBeacon(beacon).upgradeTo(newImplementation);
        emit PentasealImplementationUpgraded(newImplementation);
    }

    /// @notice The implementation every Launcher proxy of this factory currently delegates to.
    function beaconImplementation() external view returns (address) {
        return UpgradeableBeacon(beacon).implementation();
    }

    /// @inheritdoc LauncherFactoryBase
    function launcherDataSchema() external pure override returns (LauncherDataSchema memory schema) {
        schema.description =
            "Pentaseal sealed-bid allocation launch: five 100,000-token lots, one fixed ticket per wallet, FHE-encrypted bids ranked top five, uniform clearing price (5th-highest bid), Flap V2 pool seeded at that price. Testnet prototype.";
        schema.isArray = false;
        FieldDescriptor[] memory fields = new FieldDescriptor[](9);
        fields[0] = FieldDescriptor({
            name: "name", fieldType: "string", description: "Token name (1-64 bytes)", decimals: 0
        });
        fields[1] = FieldDescriptor({
            name: "symbol", fieldType: "string", description: "Token symbol (1-16 bytes)", decimals: 0
        });
        fields[2] = FieldDescriptor({
            name: "meta", fieldType: "string", description: "Flap IPFS metadata CID (empty allowed, <=256 bytes)", decimals: 0
        });
        fields[3] = FieldDescriptor({
            name: "quoteToken",
            fieldType: "address",
            description: "Portal-enabled 18-decimal quote token; address(0) = native BNB",
            decimals: 0
        });
        fields[4] = FieldDescriptor({
            name: "salt",
            fieldType: "bytes32",
            description: "Vanity CREATE2 salt; predicted token address must end in 0x7777",
            decimals: 0
        });
        fields[5] = FieldDescriptor({
            name: "ticketUnits",
            fieldType: "uint256",
            description: "Fixed ticket in tick units (e.g. 1000 = 1,000 test USD at unitScale 1e18)",
            decimals: 0
        });
        fields[6] = FieldDescriptor({
            name: "reserveUnits",
            fieldType: "uint256",
            description: "Minimum clearing price per lot in tick units (e.g. 300 = 300 test USD)",
            decimals: 0
        });
        fields[7] = FieldDescriptor({
            name: "unitScale",
            fieldType: "uint256",
            description: "Quote wei per tick unit (e.g. 1e18 for an 18-decimal token; 1e15 for BNB millis)",
            decimals: 0
        });
        fields[8] = FieldDescriptor({
            name: "closeTime", fieldType: "uint256", description: "Bidding close Unix timestamp", decimals: 0
        });
        schema.fields = fields;
    }
}
