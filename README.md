# City Rescue

Seven city editions of the local pass-and-play rescue game: Liverpool, Bristol, London, Glasgow, Paris, Amsterdam and Dublin.

Open index.html, choose a city and 2–4 crews, then start the shift. The city determines all 21 call locations, connector names and board title. New game returns to city selection; starting resets all progress.

## Rules
- Start at Finish on the inner track. Roll a die, plus vehicle boost, to move clockwise.
- Resolve calls at three distinct city locations, then land on Finish to win.
- A call needs 4 or more on the die plus vehicle skill (1 with the +2 vehicle). One attempt per visit; success earns £200.
- Assignment spaces give a target location; resolving its call adds £200 bonus cash.
- Supply stores sell +1 movement for £200 or +2 for £400.
- Tax costs £200 (minimum balance zero); Bonus Cash grants £300.
- Go Back moves back 3 spaces and applies the destination action.
- City Spin randomly gives +£200, -£100, +£300, or moves ahead 3 spaces and applies the destination action.
- At either shared connector choose whether to switch tracks. Taxi Ride offers either connector on either track. Only one transport choice per turn.

All editions use the approved 32-position outer / 16-position inner layout. Two shared connectors mean 46 distinct board spaces. This is a local prototype with no accounts, online multiplayer or database.

Board SVG and PNG exports are in assets/boards. Run `node tests/game.test.cjs` for the game logic checks. Browser interaction testing remains necessary before release.

UK cities use pounds (£); Paris, Amsterdam and Dublin use euros (€). One credit equals 100 in the selected currency, with starting cash of £300 or €300. All prices and rewards above use the selected city’s currency.
