# Just Natural Expansion

[Visit the offical Wiki for all the information on new Minigames, Achievements, Upgrades, Heavenly Upgrades, and Puzzle packs.](https://github.com/dfsw/Just-Natural-Expansion/wiki)

**The Just Natural Expansion Mod** enhances the Cookie Clicker endgame without disrupting core gameplay, staying true to the spirit of the vanilla experience. It introduces new achievements, upgrades, goals, stories, puzzles, and minigames, all specifically designed for late/mid-game progression, so early players may not immediately notice many changes. 

By default, the mod adds no upgrades and marks new achievements as shadow, allowing leaderboard and competition focused players to pursue extra challenges without affecting their current gameplay. 

Players aiming for higher scores and a more rewarding late-game can enable mod features one by one, while also converting shadow achievements into regular ones to gain extra milk for their efforts. These upgrades can be disabled at any time, and shadow achievements can be re-enabled via the options menu. However, a permanent shadow achievement will be awarded to mark that you have used the mod outside of leaderboard/competition mode.

#### Special Thanks

Big thanks to the amazing folks in the [Cookie Clicker Discord](https://discord.com/invite/cookie), whose late-game wisdom and strategic tips helped shape this mod into what it is today. 

Thank you to the "beta" testers who were willing to help me balance and test, I have now struck a balance between people saying things are too hard and things are too easy, which I suspect is the sweet middle ground. 

Special thanks to CursedSliver, The_1_Shadow, Kyle, Fractyl, and Narhard GD for donating art to the mod, anyone who wants to improve and donate art is more than welcome as it is not my skillset, all art is temporary until someone donates something improved. 

## Installation Directions

Installing mods and add-ons for Cookie Clicker can feel intimidating if you’ve never done it before. To get some background, check out this [guide from the wiki](https://cookieclicker.fandom.com/wiki/Add-Ons) Below, you’ll find specific instructions to help you get everything set up.

#### Web (Preferred)

##### [CookieClickerModManager](https://github.com/klattmose/CookieClickerModManager) - Recommended
`https://cdn.jsdelivr.net/gh/dfsw/Just-Natural-Expansion@latest/JustNaturalExpansion.js`

##### [Bookmarklet](https://www.freecodecamp.org/news/what-are-bookmarklets/)
```javascript
javascript:(function(){Game.LoadMod('https://cdn.jsdelivr.net/gh/dfsw/Just-Natural-Expansion@latest/JustNaturalExpansion.js');})();
```

##### Direct Console Loading
```javascript
Game.LoadMod('https://cdn.jsdelivr.net/gh/dfsw/Just-Natural-Expansion@latest/JustNaturalExpansion.js');
```

#### Steam
Link to [Mod Loader](https://steamcommunity.com/sharedfiles/filedetails/?id=3572744159) on Steam. You can also search for Just Natural Expansion in the Cookie Clicker Steam Workshop.

#### Console (untested - but should work in theory)
```javascript
Game.LoadMod('https://cdn.jsdelivr.net/gh/dfsw/Just-Natural-Expansion@latest/JustNaturalExpansion.js');
```

#### Mobile
The mobile version of Cookie Clicker does not support mods at this time.

#### Compatibility Notes
- **CCSE Compatible**: Works with Cookie Clicker Script Extender
- **CCMM Compatible**: Works with Cookie Clicker Mod Manager
- **Cookie Monster Compatible**: In order to get Cookie Monster cost calculations to reflect correctly please load it first. 
- **Spell Planners**: Just Natural Expansion should work with all spell planners, if you find any exceptions please report them.
- **Load Order**: For best compatibility, load other mods first
- **Heavenly Upgrade Expansions**: There are several mods that add additional heavenly upgrades, while JNE strives to be a good neighbor in this ecosystem you may experience unexpected behavior or functionality running several of these at once. 


## Changelog  
### Version 0.9.3
* Save file is now more condensed and hopefully more stable (shorter write times).
* Fixed a bug that might have caused Krumblors third slot loading slowly or being lost on reload. 
* Oyxmel of Insanity is now save scumming safe. 
* Third dragon slot items now properly work with the Sugar Predictor while offline, also fixed a bug with vanilla and Rigidel that suffer the same offline affliction. 
* Click to advance news ticker behavior is disabled when an Unfortunate Cookie is being shown. 
* All is well and Six bells will no longer spawn a golden cookie when the Golden switch is on. 
* Generation 5 clone escape puzzles are now live, easy will be easier, hard will be harder. They should play more interesting and be more fun. 
* Minor bug fixes, improvements, and code cleanup. 


### Version 0.9.2
* Nonuple casting now provides helpful console debugging info on attempts with over 4 FTHOF cast. 
* Seasons getting stuck after certain puzzles should now be fixed.
* Downline players with large numbers of players should no longer see their news ticker flooded with player quit messages. 
* Potions you do not have the reagents to make will be faded out. 
* Fever nightmare tooltip now tells you how long your last one took to pass (until 50 potions unlock), good luck on those world record attempts! 
* Using a sugar lump in Clone Escape will now reroll your reward as well as reset the cooldown. 
* Clone Escape now has a setting in options to use color blind friendly highlighting. 
* Various fixes to Accomplishmint for the new Heavenly Upgrades in 0.9.0.
* Some fixes to certain item lifetime counts getting wonky (Wrinkers, bingo wins, etc)
* Balance changes and tweaks.
* Minor bug fixes, improvements, and code cleanup. 


### Version 0.9.1
* Fix for a compatiability issue with Frozen Cookies and popping Golden/Wrath Cookies. 

### **Version 0.9.0 - Major Version - Heaven and Hell**
* Added 53 new Heavenly Upgrades bringing the total to 150. There is a lot to discover and hopefully new content for those JNE end game players and some new stuff for mid JNE game people as well. 
* Some existing heavenly upgrades may have been reordered, repriced, buffed, or nerfed. Hopefully nothing too devasting for anyone (please read Sugar predictor I to IV descriptions), but as always I am open to community feedback. 
* Added a handful of new achievements to go along with the new heavenly upgrades.
* Fixed a bug that would prevent the fortune cookie sounds from playing on Steam. 
* Fixed the order a lot of things (cookies, HUs, etc) show up in the stats menu to be more logical. 
* Potion Class Rabbit Feet are now called Lucky Charms and may be found on Easter Golden Cookies and by collecing Wishbones from Turkeys during Thanksgiving.
* Shift clicking a corner tag in Clone Escape now rotates corner tags in reverse direction, control+shift clicking clears a corner tag. 
* Spirit of Protection and Ointment of Plenty have had their effects buffed.
* Tears of Landis potion is now less destructive and Dew of Secrets is a little better. 
* Other tweaking and balancing of potions. 
* You may now hold shift when clicking to discard a newly discovered potion instead of using it, but you will not learn the recipe. It can be remade with the same recipe at a later time. 
* Generation 4 Clone Escape puzzles now featuring two clue types! More balanced, more dificulty attuned, more fun, and all that stuff too. 
* Slogreth's behavior once again matches his description in regards to potions.
* Minor bug fixes, balance changes, improvements, and code cleanup. 
* As a fun aside the previous Heavenly Upgrades patch was released in December of last year too, its a Christmas miracle!

### Version 0.8.6
* Fix for Thanksgiving cookie display on Steam version, one of these days Orteil will update Steam and these headaches will go away. 

### Version 0.8.5
* Clone Escape minigame 5 Free Yous now awards 5 Yous as if you had bought them. 
* More tweaking to Downline actions, this time mostly bumps in power for under-used actions.
* The Lunar New Year year will no longer change when one of the effects to remove previous season changes is used. 
* Expanded Clone Escape Glossary.
* Fixed some CSS layout issues in Clone Escape.
* Minor bug fixes, improvements, and code cleanup. 

### Version 0.8.4
* Toggling on and off minigames could unlock the Black Friday Coupons, ive closed this exploit. 

### Version 0.8.3 - Gobble Gobble
* Just in time for the holidays, come celebrate overeating and mindless consumerism like only an American can, with Just Natural Expansion’s new Thanksgiving season. Collect erratic turkeys and find Black Friday coupons for valuable upgrades to all 8 minigames!
* Breath of Growth and Cloneconomics can now both be used together.
* Some Potion Reagents can be awarded through additional actions.
* Effects that target buffs and debuffs now consider lasting spell effects from Grimoire to be buffs or debuffs, added due to extreme community demand.  
* Slightly reduced the power of the “Golden Cookies spawn faster” Clone Escape reward.
* Terminal minigame slot queue icons are now more descriptive.
* Terminal now has the option of activating all 3 loans at once.
* High levels of the JS Console could accidentally award an extra execution slot in Terminal. This has been fixed, sorry if you see one fewer slot.
* Mega Click popups notifications have had their default cooldown increased and can now also be completely disabled in Options. Neither effects the ability to get a Mega Click. 
* You must now exit Frozen state in Downline to add new actions or release the Fractal Engine Minigame. 
* Some tweaking to Downline action stats to try and make things a bit more balanced. 
* Heavenly upgrade seeds are now reflected in the seeds unlocked totals in the Garden seed catalog. 
* Fixed a couple of calculation errors with some Heavenly Upgrades, most are now more favorable to the player.
* Fixed a bug that could cause naturally starting vanilla base seasons from properly ending. 
* Clone Escape Scenarios have been updated to generation 3 they are now 18.27% more fun and 48.333% more aligned to difficulties. Easy are easier, harder are harder, top tier is now just evil. Any in progress puzzles will be lost on save load, finish your active puzzle before loading the new patch if you want to keep it. (Yes I just made up percentages)
* If your save is older than August 2026 or v0.6.7 you may see minor loss of save data, this only applies to your last save, so if you have saved since August there is no concern. 
* Minor bug fixes, improvements, and code cleanup.

### Version 0.8.2
* Clone Escape has a new hint/supervisor system that should be much more reliable in showing the minimal set of clues needed for the shown hint. 
* Puzzles have been regenerated using an updated engine, they include more clue types, more diversity of clues, better phsyical trait clue systems, and will hopefully better align to difficulty tiers. They also should be even more fun to play. Any puzzle mid-solve will be lost on game reload with the updated set. 
* Physical trait clues (has a beard, wears glasses) will now highlight those cells when you mouse over the keywords in the clue. Clues may now reference multiple traits at once. 
* Clone Escape can no longer give rewards that are for minigames that the user has not yet unlocked. 
* Moved a couple of tier rewards around based on feedback.
* Added a glossary to Clone Escape to quickly look up the definition of various keywords.
* The two custom buffs from Clone Escape now properly restore on save reload. 
* Flawless solves in Clone Escape will result in a 50% reduced cooldown on your next scenario. 
* Player hypnosis in Downline has new effects. 
* Soil Inspector fixes for Wood Chips and Supreme Intellect
* Downline now adds an action slot each Fractal Engine level until 10 slots are unlocked. 
* Downline trend indicators no longer blink when a bar is maxed.
* Some small potion tweaks to behavior mostly around how they respond to edge cases involving potions of chaos. 
* Downline interface updates are throttled during boost now so higher speeds arent rendering more often. 
* Nepenthe of Undoing if used while another Nepenthe of Undoing is active it will overwrite the first buff while stealing the remaining time from it. 
* Potion of Chaos can no longer grant a prestige potion effect if you already have that prestige potion brewed, brewing, or its buff active. 
* Minor bug fixes, improvements, and code cleanup. 

(There was no 0.8.1 version and I don't want to talk about it.)


### **Version 0.8.0 - Major Version - Clones!**
* Introducing Clone Escape, an entirely new minigame for the Yous building. You have been hired as a temporary worker for the highly respected Clone Recovery & Sorting® company. Your task is sorting out who is a clone and who is an authenic. Use logic, reason, and deduction to accomplish your task and earn powerful combo building rewards. 
* Discord link works on Steam again, come join us!
* Downline now provides full prestige CpS even when frozen but current round CpS is still reduced. 
* Hardened the save/restore system further for a potential edge case that might cause mod achievements being lost on a failed load. 
* Terminal Minigame achievements are more…achievable
* Minor bug fixes, improvements, and code cleanup. 

### Version 0.7.3
* Fever nightmares now properly reset failed potion counts which is used for various things. 
* If you are running CYOL the Just Natural Expansion Sugar Predictor user interface will be hidden to prevent conflicts.
* Annualized returns upgrade now also shows Cookies Per Click in the stats menu when owned. 
* Finishing the Mysteries of the Cookie Age puzzle pack will now award you a 10% increase to random drop chances. 
* Fixed some rendering issues with a couple of puzzles for Firefox users. 

### Version 0.7.2
* Fixed a crash that could happen on steam when entering Accomplishmint mode. 
* Fixed a bug that would grant building CPS increase to building discount upgrades. 
* Changed how Morroween effects CPS so its behaves like Cyclius in terms of Raw CPS. 
* Better prevention of banned achievements in Accomplishmint mode. 
* Minor bug fixes, improvements, and code cleanup. 

### Version 0.7.1
* Fixed a bug that could result in lost achievement progress if you attempted to reload a save on the ascension screen while in Accomplishmint mode and reloaded into a game without the mod being loaded. 
* Major refactor and reworking of Mysteries of the Puzzle Age to make things more stable and maintainable. 

### **Version 0.7.0 - Major Version - A New Challenge**
* New challenge mode, Puzzle Mode. Allows you to play without earning prestige but with everything unlocked to complete the puzzle pack. Puzzles are no longer restricted to end game players, anyone who can ascend can complete them now. Challenge modes are started by selecting the cookie icon during ascension. 
* New challenge mode, Accomplishmint. Temporarily reset all your achievements and play against a sped up version of Cookie Clicker to see how many achievements you can earn in 60 minute limited version of Cookie Clicker. 
* Two new kittens have found their way into the mix for those who are really pushing those achievement counts up. 
* New fish icons and achievements.  
* General art updates, as always thank you to our volunteer artist who have made donations. 
* Puzzles that require seasonal orders are now more accepting of the order that April Fools day and Easter may appear in certain calendar years.
* Fixed a couple of end-level puzzles with various issues, thanks Leah! 
* Minor bug fixes, improvements, and continued code cleanup. 

### Version 0.6.8
* Fixed a bug that could prevent some achievements from showing when running the game in non-English. 
* When adding reagents to the potions brew queue if the reagents will brew an already known potion the text of the button will now be updated to green. 
* Fixed a bug that would not let you buy some upgrades even if you had enough for them (buy price was calculated before discounts).
* Fixed a bug that could reaward terminal minigame achievements. 
* Golden stopwatch time remaining countdown has smarter formatting. 
* Version number is now less punny however the next version number becomes risky. 
* Minor bug fixes, improvements, and continued code cleanup. 

### Version 0.6.7
* Fixed a handful of puzzles that would not detect a proper solve after save scumming. 
* Added a toggle button in options to turn on extra stats for those who missed that data after the last patch. These are mostly tracking for progress on items for expansion achievements when those achievements have been won already. This setting is off by default. 
* Fixed a bug that would prevent reindeer from spawning if the user ascended while Decoction of Winter misbrew effect was active. Also tweaked a handful of other edge case issues with this potion. 
* After an ascension donut upgrades were not made available until a refresh or save load, this has been fixed. 
* Fixed a mod conflict that could result in dragon aura swaps in Terminal from causing the dragon aura window to misrender. 
* Minor bug fixes, improvements, and continued code cleanup. 

### Version 0.6.6
* Improvements to the save/load systems to prevent data loses in edges cases where things go terribly wrong. 
* There was a bug that didn't always unlock the freebie potion in Potions Class on a fresh install, that has been fixed. This only applies to unlocks before Fever Nightmares. 
* Order of the Enchanted Whisk Upgrade could mistaken reapply its buff multiple times. This has been fixed. 
* I feel the need for seed achievement is now more forgiving and sadly more cheesable. 
* Stat menu items that exists for tracking specifically for one off achievements are now hidden when the achievement has been earned. 
* Added a sugar lump spending action to the Potions Class minigame that lets you speed up brewing and discovery, tied to existing minigame cooldowns. 
* Just Natural Expansion heavenly upgrade plant restore logic that overwrites empty garden spots with custom plants on load now also considers Meddleweed to be the same as an empty tile. In short you shouldn't lose custom plants to weeds on loads anymore. 
* Fixes on certain puzzles that broke when user was save scumming. 
* Minor bug fixes. 


### Version 0.6.5
* Fixes a crash that could occur if Lunar New Year expired while the game wasn't running. 

### Version 0.6.4
* Fixed a bug that could lose minigame save data in certain network failure events. 
* Fix for the toggle for Cookie Calculations Heavenly Upgrade not showing on Steam. 
* Reworked the logic for items that affect the mana regen rate in Grimoire to be more centralized and therefore hopefully more stable.
* Potion discovery time has been reduced from 5 minutes to 3 minutes. 
* Minor bug fixes, performance improvements, and other fixes. 

### Version 0.6.3
* Compatibility adjustments for certain third party mods.  

### Version 0.6.2
* Lots of new/updated art as the ground work is being laid for the next major version. 
* Fixed several upgrade/achievement descriptions that had typos or other issues in them. 
* If for any reason the custom sprite sheet fails to load from github the mod will try a fallback address now. 
* Added a cooldown to the popup for Mega Clicks so autoclicker users arent spammed by it. Defaults to 50ms but customizable via Game.JNE.megaClickCooldown = 50; in browser
* Minor bug fixes, performance improvements, and other fixes. 


### Version 0.6.1
* New artwork for tiers and cookies baked all time and some other ones. 
* Building and Kitten upgrades now have proper named tiers. 
* Fix for Morroween not storing his start time the first time he is used in a game. 
* Fix for Balm of Merlin not retaining its mana hook when a new save is loaded into the game without reloading the browser. 
* Fixed several potions that would lose their effect when reloading a save without reloading the game. 
* Fixed a bug that would result in reagents being lost on save/load if they were in the brew slots but not yet used to make a potion. Reagents in the brew slots are now preserved in the save. 
* Fix for some vanilla minigame reagent drops when savescumming.
* JNE Kittens no longer make assumptions about the gender of the player <3.
* In this weeks edition of CursedSliver forces me to nerfs things. Blood of the Craftsman is now capped at an acension max of 50 buildings of each type gained. This should likely never effect most people but does prevent someone from exploiting it. You would need to consume >100 of these to be capped per ascension (owning all 20 buildings). 
* Also thanks to the aforementioned exploit professional Extract of Cadence can now only ever add 1 minute total to any individual buff. This means casting it multiple times may be capped for buffs that were already extended by the full minute. It will still effect all buffs but no single buff may be continously extended. 
* Minor bug fixes and improvements.


### **Major Version 0.6.0 - Potions, Balance, and Bugs!**
* Potions Lab now has its own Prestige system, accessible after unlocking all potions, if you can find the slightly hidden access. There’s a lot more to discover, and even more alchemy fun awaits.
* Refactored a bunch of stuff to hopefully make compatibility with other mods more stable, so we see fewer crashes, lockups, and performance issues. It is still recommended to load Just Natural Expansion last in your mod list if you are running multiple mods. While this makes things more stable, it touches a lot of different code points. I believe I have tested thoroughly, but please report anything that is not working right.
* Fixed a bug with Balm of Merlin not applying correctly.
* Updated the tooltip for Sparkling Sugar Cane and made it a little less cheeseable.
* Fixed some potential exploit mechanics around the Bingo Center Slot Machines that CursedSliver ruined for everyone.
* Hopefully, the bug where Guilded Allure shows up twice on reload has been fixed, though it has always been kind of a pain to reproduce exactly how to get it to break for testing.
* Downline Rebranding has had its requirements reduced. There’s really no reason Rebranding has requirements other than to hide the action until the player has started a run.
* Minor Downline balance tweaks.
* Multiple fixes and improvements to running in Born Again mode.
* The building upgrades that provide cost discounts are now more powerful. The vanilla game is very stingy with handing out building discounts, so I have always been very careful about providing discounts that are too powerful here.
* The building upgrades that provide efficiency boosts are now more powerful as well. These should have been more powerful from the start.
* Removed some mod achievements that weren’t really useful or fun, such as ascending X times or cursor ownership. Also added a couple of new ones.
* Revised Make X from Clicking achievements to be more in line with expected game progression. This means you may be awarded some achievements as soon as the new version loads.
* Seasonal Reindeer achievements have been combined into a single achievement for finding a reindeer in all non-Christmas seasons. If you have already earned any of these achievements, your progress is remembered.
* Minor bug fixes, improvements, and balance tweaks.
* Remember to back up your save frequently!

### Version 0.5.8
* Fix for data loss issue with heavenly upgrades. If you lost purchase status for heavenly upgrades ping DFSW on discord and I can restore them for you. Sorry about that!

### Version 0.5.7
* Fixed a bug with God of All Gods that would only track the time a god was slotted when they became unslotted. 
* Eagled eyed Downline players may find its now slightly easier to see how much boredom an action is creating. 
* Updated the wording on a couple of early Mysteries of the Cookie Age puzzles to hopefully fix up some common snags people were having. 
* Fixed a bug when buying buildings in order to sell them in certain puzzles that would result in a win not being registered under specific conditions. 
* Holobore was not told what the Golden Cookie Predictor was and as such he reacted poorly to it, we have put him through a weekend seminar on it and he now behaves much better. 
* Solvent of Substitution is smarter about awarding reagents. 
* Minor bug fixes and improvements. 


### Version 0.5.6
* Fixed a potential crash if a saved game was loaded while lunar new year season had expired without the mod installed.
* Cleaned up and redid some icons that had been bothering me for a while.
* Slightly increased the drop rate for Dragon Harvest and Flight in Lunar New Year.
* Fixed the ordering of some achievments that got messed up in some migration a while back. 
* Minor bug fixes and improvements. 

### Version 0.5.5
* Fixed some bugs with lantern count displays in stats. 
* The data file is never cached anymore, because that was stupid and painted me into a corner. 
* Refactoring how building upgrades work to make the mod more compatible with Cookie Monster Mod.  

### Version 0.5.4
* Lunar New Year! Come celebrate with Just Natural Expansion with this brand new holiday season just released. Find your lucky year and collect lanterns and blessings, may your path be prosperous this year. 
* Support for new season through terminal, cookie age, potions class, etc. 
* Fixed a bug that would cause Cookie Monster to enter an infinite loop when using potions that touched the Effs array. 
* Option O loading should no longer break some Grimoire related heavenly upgrades
* Minor tweaks to Potions Class Reagent drop conditions/rates for balance. 
* Pivot! in Downline may now only be used once an hour. 
* Downline prestiage releases are now sped up in the golden ratio, which honestly makes more sense than what we were doing before. 
* Additional bug fixes, stability improvements, and general code cleanup and simplification.

### Version 0.5.3
* Updated the logic of how aerated soil works to make it more inline with the intention of the upgrade. 
* Fixed a whole bunch of issues that could be caused by rapid save scumming before the mod had fully had a chance to load. 
* Fixed a bug that would prevent plant all from working after loading a new save. 
* Spell Slinger achievement now properly awards again.


### Version 0.5.2
* Fixed a bug in Potions Class that could allow you to get a 6th reagent if you had unused items in the brew area.
* Fixed a bug in Potions Class that could forget a discovered potion if a save was reloaded while it was in a "use to discover" state.
* Tweaked multiple reagent drop rates, mostly to be more generous.
* Tweaked some potion brew times; this wasn't as generous.
* Drop conditions for the Pure Cane Sugar reagent have been updated.
* The total number of potions consumed now appears in the Potions Class UI.
* The "unknown potions you can make with current reagents" label now properly understands discovered but unused potions.
* Essence of Cheer potion is now neater and more interesting.
* Extract of Cadence is now a bit less overpowered, but still crazy strong.
* Fixed a bug with Reduction of Silica that caused terminal cooldown to be cancelled instead of reduced.
* Slimy Pheromones heavenly upgrade has been slightly nerfed.
* Downline prestige speed-up has been toned down a little.
* Downline now shows bar direction hint indicators to give an idea of rise/fall.
* Downline now provides 1 action slot per level up to level 10, with a minimum of 3 slots.
* Fixed a bug that could forget the purchased status of plant heavenly upgrades.
* Fixed an ascension-related exploit for Morroween.
* Fixed a bug that could prevent some reindeer-related achievements from being awarded.
* Mod upgrades now count toward vanilla "total number of upgrades owned" achievements.
* Additional bug fixes and stability improvements.

### **Major Version 0.5.0 - Potions Class, an Alchemy Labs Minigame**
* Introducing the third new Just Natural Expansion minigame! Enter the [Alchemy Labs Potions Class](https://github.com/dfsw/Just-Natural-Expansion/wiki/Alchemy-Labs-Minigame-Potion-Class) and learn to gather rare reagents, brew powerful potions, and discover dozens of strange new recipes. Search throughout the world for more than 20 exotic ingredients, experiment with unusual mixtures, and uncover an entirely new branch of cookie science. Potions Class unlocks at level 1 Alchemy Labs when minigames are enabled in the Options menu.
* Terminal minigame support for Potions Class. 
* For a certain Mysteries of the Cookie Age puzzle "heart" now accepts two different meanings, thank you for the feedback!

### Version 0.4.5
* Fixed a bug in Downline that would pretty much always give a user 10 action slots regardless of building level.  
* Downline now supports Reality Bending for a 1/10th Supreme Intellect bonus to its gameplay. 
* Downline has a nice new shiny background image, it really ties the whole game together I think. 
* Improvements to the Sugar Predictor heavenly upgrade with much appeciation for staticvariablejames research and feedback. It is now more accurate and supports Rigidel in more creative ways such as with supreme intellect. 
* There was a bug that could cause disabling minigames to lose minigame specific achievement won states, this has been fixed. 
* Cleaned up some code and improved stability in several places.
* Fixed some heavenly upgrade wonkiness mostly around UI stuff but everything should be a bit better there now. 
* Fixed a bug that could have resulted in lost mod saved data if the game crashed during loading, still please back up regularly. 
* Staging of functionality to implement future minigames.

### Version 0.4.4
* Due to some merging issues I undid a couple of previous fixes, this update restores those fixes. 

### Version 0.4.3
* Tooltips should behave a little better in Downline Minigame and Mysteries of the Cookie Age statuses now. 
* Fixed a bug in the heavenly ugrades which may have caused the consumable fortunes to be restored more often then they were suppose to. 
* Fixed a bug that could have caused unexpected behavior when trying to edit a perm upgrade slot with Edible Pens. 
* Fixed various heavenly upgrade garden plant issues, garden minigame sure is a royal pain to work with. 
* A couple of updated icons thanks to Fractyl for the donation of improved art. 
* Various other small bug fixes and improvements to stuff that probably only I noticed. 

### Version 0.4.2
* Fixed various and surprisingly widespread issues that crept in with the last major update that interfered with proper spell casting and prediction. Everything should be compatible with other mods and FTHOF Planners again. My bad.

### Version 0.4.1
* Downline should now have better background support for continuing to run when the minigame is closed or the tab isnt frontmost. If the garden continues to tick Downline should as well. 
* Fixed a bug that caused some odd behaviors with pantheon god unslotting and worship swap consumption.  
* Updated some Cookie Age puzzle wording to clear up common sources of confusion.

### **Major Version 0.4.0 - Downline a Fractal Engine Minigame**
* Introducing a whole new minigame for Cookie Clicker! The [Fractal Engine Minigame: Downline](https://github.com/dfsw/Just-Natural-Expansion/wiki/Fractal-Engine-Minigame-Downline) get to experience what its like to run your own version of Cookie Clicker, recruit players, release features, engage in shady marketing, and hype up your game to make it the best idle game ever. Unlocked at Level 1 Fractal Engines when Minigames are toggled on/off in the Options Menu. 

### Version 0.3.7
* Fixed a bug that could miscount total wrinklers and stock totals on ascension. 
* Fixed modded kittens from not being able to be used in permanent upgrade slots.
* The Holiday Hoover and Merry Mayhem achievements have been given more time to account for the vanilla game changes to drop rates for those achievements. 
* Fixed a bug where vanilla pantheon gods would get stuck in slots after being unslotted following a custom god restoration.
* getTimeMod now hooks in a more friendly way to other mods as per request from CursedSliver.
* Various Mysteries of the Cookie Age puzzle fixes, tweaks, and improvements.
* Mod save data is now much more compact and efficent 
* You now have the option to set a different sound effect for Fortune Cookies appearing than you use for Golden Cookies when you own the Fortune Tolls for You heavenly upgrade. 
* The Sugar Predictor heavenly upgrade now works much better after ascensions without needing to reload. It also works better before Bingo Center is purchased. 
* Simplified logic and code in several areas, improved stability

### Version 0.3.6
* Fixed a bug that could cause Heavenly Upgrade custom plant seeds unlock not to save properly. 
* Fixed a regression that would cause Doordashing every day, Second day takeout, and Chinese leftovers to not reliably work as intended. 
* Fixed a UI bug with Sugar Predictor when having more than 600 Grandmas owned on a lump that requires 600+. 
* Fixed a bug that could cause sugar predictor to be inaccurate if a lump was harvested while computer was asleep. 
* Tweaking Slot Machine Jackpot win rates and making the notification for them a bit more sticky.
* Seasonal reindeer achievements are now more stable and reliable. 
* Fixed a bug that prevented the item in the expanded (Heavenly upgrade/aura) 11th and 12th slots of the terminal minigame from saving and restoring on load.
* Updated Fortune Tolls For You heavenly upgrade to take advantage of the new ticker hook added with the last vanilla version update. 
* Improved pantheon custom god save restortation logic to fix some funky behavior that was bothering mostly me. 
* Various other small bugs and fixes.

### Version 0.3.5
* Heavenly upgrade Mega Clicks can no longer consume RNG generation values.
* Fixed a regression that could allow a user to harvest multiple sugar lumps at once. This was a byproduct of the fix for sugar lump harvesting that rerolled the random seed.
* Fixed a crash that could be caused by the setup of Wholesale Discount Club and CCSE.
* Added more robust awarding logic for the Ascension Forfeited achievements to deal with third-party mod conflicts.
* Fixed a bug that could prevent Box of Donuts upgrades from saving their purchase state.
* Fixed a bug that would allow unintentional low mana cycling of Gambler’s Fever Dream to enable infinite spell cycling.

### Version 0.3.4
* Hotfix

### Version 0.3.3
* Fixed a sugar harvesting bug that would allow a user to reroll the random seed unintentionally.
* Fixed a bug that would cause Doordashing every day, Second day takeout, and Chinese leftovers to regenerate fortunes too often.
* Fixed a bug that could cause a conflict with CCSE based mods and not restore saved god info. 
* Additional Cookie Clicker 2.057 Beta fixes and support. 

### Version 0.3.2
* Improvements to make JNE heavenly upgrades and CYOL (3rd party mod) more compatiable. 
* Treading water achievement now exempts using Solgreth, Spirit of Selfishness as a win condition.
* Adjusted values for Hellish hunger and Ravenous leeches upgrades. 
* Fixed a bug that caused Cookie Fish not to be clickable in Cookie Clicker 2.057 Beta. 

### Version 0.3.1
* The heavenly upgrade patch is now fully compatible with FTHOF Planner v1-6, Clairvoyance, and Fortune Cookie mods. As a design choice Gilded Allure spells will not shuffle into GFD anymore. 
* Fixed a bug that would crash old saves with permanent upgrade slots items that were created before our previous fix. 

### **Major Version 0.3.0 - Heavenly Upgrades**
* Introducing 97 new heavenly upgrades for your clicking pleasure. Unlocked after purchasing the Unshackled You vanilla heavenly upgrade. You can find the new upgrade tree to the left of the existing vanilla tree. Existing players will need to turn on Heavenly Upgrades in options.
* Fixed an exploit in the terminal minigame that allowed the user to spam execute radpidly to get the program to execute multiple times in a row. 
* Compatibility updates for Cookie Clicker 2.057 Beta. 


### Version 0.2.1
* Updated several production achievement descriptions to correct the use of wrong notation numbers. The logic was always correct, but the descriptions were incorrect. Thanks to Reddit user mei_ch.
* Cleaned up some outdated code that was hanging around.
* Several quality-of-life fixes to the terminal minigame to improve layout and behavior.
* Terminal minigame: fixed a bug that could cause Shimmering Veil to break if placed after click generators on laggy computers. 
* Fixed Garden Sacrifice achievements to track the existing sacrifice counter.
* Fixed an exploit that could award Spellslinger via save-scumming.
* Fixed a bug with In the Shadows not being awarded due to character encoding mismatches.
* Holding down the Shift key while viewing a completed Mysteries of the Cookie Age puzzle will now display the original clue you solved. Thanks to CursedSliver for the idea.
* Various puzzle tweaks in Mysteries of the Cookie Age to reduce tolerance and make things more fair to solve; no puzzle logic has been updated.
* Fixed the vanilla bug that could corrupt a save file if two spirits are swapped before a save. Many thanks to Fillexs and CursedSliver for the code and guidance on the fix.
* Fixed a bug that would apply mod upgrades in permanent upgrade slots in Born Again mode when they shouldn’t have been.
* Many additional small fixes and UI improvements.


### **Major Version 0.2.0 - Terminal a Javascript Console Minigame**
* Introducing a whole new minigame for Cookie Clicker! The [Javascript Console Minigame: Terminal](https://github.com/dfsw/Just-Natural-Expansion/wiki/Javascript-Console-Minigame-Terminal) allows the player to write programs for Cookie Clicker to automate actions and create perfect combos or crash the system and ruin their setups. Unlocked at Level 1 Javascript Consoles are toggled on/off in the Options Menu. 

### Version 0.1.2
* Updated pricing on building upgrades.
* Fixed some kitten icons to be less melty and sad.

### Version 0.1.1
* There is a longstanding vanilla game issue/bug/feature with sugar lumps being harvested during lag, which caused Choose Your Own Lump Mod (CYOL) to be inaccurate and unreliable. The Spiced Cookies mod fixed this, but it’s no longer being updated or maintained. That was the only reason I used the Spiced Cookies mod. Now, JNE quietly fixes this issue, and CYOL will show a discrepancy of 0 for planning purposes. It’s one of those small quality-of-life tweaks that probably only I care about, but now everyone is forced to live with anyways.
* Fixed a bug that made some Just Natural Expansion cookie upgrades stronger than they should have been. 
* Fixed a bug that could cause unbought upgrades to quickly flash for one frame as available for purchase even if they aren't, also the season cooldown bar doesn't blink every few seconds anymore as a byproduct of this fix. 

### **Major Version 0.1.0 - Mysteries of the Cookie Age**
* [Mysteries of the Cookie Age](https://github.com/dfsw/Just-Natural-Expansion/wiki/Mysteries-of-the-Cookie-Age) Expansion Patch. May you enjoy your puzzling.
* Fixed a bug that would prevent users from using Just Natural Expansion upgrades in Permanent Upgrade Slots. 
* Made several fixes and improvements to the first run/install system to be a much more smooth experience.

### Version 0.0.11
* Ask and you shall receive, the "mid" achievement names have been replaced with more interesting ones. No save data will be lost as the old achievements automatically map to the updated ones. 
* [The Final Countdown](https://github.com/dfsw/Just-Natural-Expansion?tab=readme-ov-file#new-achievements) was widely criticized for being too hard. It has been made easier, HOWEVER the original unlock conditions still exists so it may be unlocked starting with 20 Cursors and counting down to 1 You, or with 15 Cursors counting down to 1 Chancemakers. I thank our beta testers especially those who have completed the harder challenge for their feedback. 

### Version 0.0.10
* Added more bake X cookies per second achievements 
* Big graphics update also prestaging the graphics for next major revision

### Version 0.0.9
* Flavor text now with more punctuation. 
* Regression in minigame achievement check fixed

### Version 0.0.8
* Fix for Frenzy Marathon achievement that could cause it not to trigger when chaining low time remaining frenzy buffs together. 
* Fixed some bugs with first run experience when not running against any other CCSE Mods installed. 

### Version 0.0.7
* Price updates for improved cookies to be more balanced and fair. 

### Version 0.0.6
* Just more work on building a robust saving/loading system. Clearly my last version was a bit optimistic about being bullet proof. 

### Version 0.0.5
* More saving/loading fixes but I think everything is finally bullet proof, I probably made that way harder than it needed to be. 

### Version 0.0.4
* Fixed a bug that could cause God of All Gods to unlock if your Pantheon wasnt fully loaded yet.
* Store lifetime stock market data even if the stock market mini game hasnt been unlocked yet
* Wrath cookie storm drops no longer count towards total wrath cookie clicks
* Rethinking and refactoring some logic around saving and loading data 
* Tweaking some achivement requirements for balance 
* Various small bug fixes throughout

### Version 0.0.3
* Back to Basic Bakers Achievement is now easier 
* Fixed a bug that could mark achivements as won improperly when loading an older save

### Version 0.0.2
* Improvements to the save/load system
* Tweaking the requirements of some achievements, mostly in the challenges section
* Fixed a bug that may have prevented option settings from working when CCSE was installed  

### Version 0.0.1
* initial version
