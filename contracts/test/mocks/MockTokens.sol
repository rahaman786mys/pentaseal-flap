// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ERC20} from "@openzeppelin/token/ERC20/ERC20.sol";

contract MockQuote is ERC20 {
    constructor() ERC20("Test USD", "USD") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

contract MockFlapToken is ERC20 {
    constructor(string memory name_, string memory symbol_, uint256 supply) ERC20(name_, symbol_) {
        _mint(msg.sender, supply);
    }
}
