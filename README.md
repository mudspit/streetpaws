# 🐾 Street Paws — A Puppy's Survival Tale

A 2D cartoon side-scrolling survival game. You are a stray puppy living behind a row of restaurants: dig through the trash, sniff out safe food, beg at café tables, dodge Animal Control and traffic, make friends with other strays and stay warm through the night.

Plain static site (HTML, CSS, JavaScript and canvas). No build step: open it through any web server.

```bash
python3 -m http.server 8000
```

## Controls
| Key | Action |
| --- | --- |
| A / D (or arrows) | walk left / right |
| W / S | step back / forward |
| Shift · Space | run · jump |
| E | interact |
| Hold Q | sniff |
| F · C | bark · sneak or rest |
| G · X | carry, share, fetch · eat what you carry |
| Tab · P · M | journal · pause · mute |

Touch controls appear on phones and tablets.

## Layout
- `img/` character and item sprites
- `js/art.js` cartoon drawing helpers, people, props
- `js/rig.js` walk rig: splits each dog into legs, tail and body and animates them
- `js/people.js` the humans: faces, hair, clothes and poses
- `js/world.js` the street and scenery
- `js/entities.js` strays, humans, Animal Control, rats, cars, food
- `js/game.js` player, survival rules, interactions, main loop
- `js/ui.js` HUD, journal, dialogue
- `js/util.js` maths helpers and synthesized sound

The earlier 3D version is kept on the [`3d` branch](https://github.com/mudspit/streetpaws/tree/3d).
