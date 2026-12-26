# The Rive boat

`hud/` is a [Rive](https://rive.app) scene, written as text (RML). It is the animated version of the
boat you see while studying: it hops when you know a card, wobbles when you don't, and the arch behind it
fills up as the session goes on.

Coracle works without it. `web/src/hud.tsx` looks for `/hud.riv`; if there isn't one, it uses the SVG
boat drawn in the same file.

## Publish it

Rive only writes a finished `.riv` for a signed-in account:

```bash
curl -fsSL https://releases.rive.app/cli/install.sh | sh     # once, in WSL
rive login                                                   # once
rive rive/hud --publish
cp rive/hud/build/hud.riv web/public/hud.riv
docker compose up --build -d web
```

On Rive's Free plan the file carries Rive's splash screen. Delete `web/public/hud.riv` to go back to SVG.

## How the app talks to it

The scene's view model, `Hud`, is its public interface. Renaming anything here breaks the app.

| Property | Type | Set by the app |
| --- | --- | --- |
| `charge` | number, 0-100 | how much of the session is done |
| `hit` | trigger | a card graded Hard, Good or Easy |
| `miss` | trigger | a card graded Again |

## Work on it

`rive rive/hud` opens a window that reloads each time you save `scene.rml`. `rive rive/hud --verify`
checks it without a window. Ask the CLI for its own docs: `rive docs --list`.

## The crew

`crew/` has sixteen more scenes, one artboard for each deck's sprite, the seal, the treasure map and the captain: `Whale`,
`ShipsWheel`, `HermitCrab`, `SeaSerpent`, `FlyingFish`, `Island`, `Anglerfish`, `Clam`, `Jellyfish`,
`TreasureChest`, `SeaTurtle`, `Argo`, `Parrot`, `Seal`, `TreasureMap` and `Captain`. Each has a state machine called `Alive`, which only loops.

    rive rive/crew --artboard=Whale      # preview one, reloading as you edit

The website doesn't use them: it draws the same creatures as SVG, animated with CSS
(`web/src/Sprites.tsx`), which loads faster and has no splash screen.
