# Too Many Santas

It's Christmas Eve and you're robbing Santa's village. A bluffing game for 3 to 8 friends, best with 5 to 7. Everyone plays on their own phone. No app, no sign-up, about 10 minutes.

**Play: https://hunghho013.github.io/too-many-crooks/**

## Start a game

1. Open the link, add your name, and tap **Start a room**.
2. Tap **Send the link to friends**. They open it, add a name, and they're in.
3. Anyone can tap **Start the heist**.

## Rules

There are eight jobs. Most presents at the end wins.

- Each job, everyone secretly picks a place to rob at the same time.
- Alone, you take all the presents. If anyone else is there, you clash and nobody gets anything.
- Presents nobody takes stay put, and more are added next time.
- Before locking in, you can tell everyone where you're going. You're allowed to lie.
- New presents are doubled on the last job.

Each player has three gadgets. Each works once per game, one per job.

| Gadget | What it does |
| --- | --- |
| Candy cane | If you clash, hook the presents anyway. Two candy canes cancel out. |
| Sack | If you're the only one there, your haul is doubled. |
| Snowman | Hide outside as a snowman. If someone gets away with presents here, you steal them. |

## Good to know

- Closed the tab? Open the same link on the same phone and you're back in your seat.
- Latecomers can join mid-game. They start level with last place.
- Short on people? Add computer players in the lobby.

## How it works

Plain HTML, CSS and JavaScript with no build step, hosted on GitHub Pages. Phones sync through free public MQTT relays (EMQX, HiveMQ and Mosquitto) and use all three at once, so one can fail without stopping the game. Messages are encrypted with a key made from the room code. One phone quietly runs the rules, and another takes over if it drops out.

It's built for friends: a determined player could read secret picks with browser developer tools.

```bash
npm test
```

`node test/live.js` plays a full 7-phone game over the real relays. `node test/join.js ROOMCODE 5` adds five simulated friends to a room.
