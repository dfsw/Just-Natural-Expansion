// Just Natural Expansion

(function()
{
    'use strict';

    var modName = 'Just Natural Expansion';
    var modVersion = '0.9.3';
    var debugMode = false;
    var BETA_MODE = false;

    // Load the custom sprite sheet  (github then jsdelivr)
    var CUSTOM_SHEET_PRIMARY_URL = BETA_MODE
        ? 'https://raw.githubusercontent.com/dfsw/Cookies/beta/updatedSpriteSheet.png?v=' + Date.now()
        : 'https://raw.githubusercontent.com/dfsw/Just-Natural-Expansion/refs/heads/main/updatedSpriteSheet.png?v=' + Date.now();
    var CUSTOM_SHEET_FALLBACK_URL = BETA_MODE
        ? 'https://cdn.jsdelivr.net/gh/dfsw/Cookies@beta/updatedSpriteSheet.png?v=' + Date.now()
        : 'https://cdn.jsdelivr.net/gh/dfsw/Just-Natural-Expansion@main/updatedSpriteSheet.png?v=' + Date.now();

    var vanillaResBase = (typeof Game !== 'undefined' && Game.resPath) || 'https://orteil.dashnet.org/cookieclicker/';
    var spriteSheets = {
        custom: null,
        main: vanillaResBase + 'img/icons.png',
        garden: vanillaResBase + 'img/gardenPlants.png',
        gardenPlants: vanillaResBase + 'img/gardenPlants.png'
    };
    function getSpriteSheet(sheetName) { return spriteSheets[sheetName] || ''; }
    // a sheet name becomes its URL; anything else (full or protocol-relative URL) is already resolved
    function resolveSheet(s) { return (typeof s === 'string' && spriteSheets[s]) || s; }
    window.getSpriteSheet = getSpriteSheet;

    function fetchSheet(url) {
        return fetch(url, { mode: 'cors', cache: 'force-cache' }).then(function(r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.blob();
        });
    }

    fetchSheet(CUSTOM_SHEET_PRIMARY_URL).catch(function() {
        return fetchSheet(CUSTOM_SHEET_FALLBACK_URL);
    }).then(function(blob) {
        spriteSheets.custom = URL.createObjectURL(blob);
        loadModData();
    }).catch(function(err) {
        console.error('[JNE] Custom sprite sheet failed to load from both URLs. Mod initialization aborted.', err);
        Game.Notify('Just Natural Expansion Error', 'Could not load required files (Github and JSDelivr both failed). Check your network/blockers. The mod will not be loaded.', [15, 7], 30);
    });

    function loadModData() {
        // off loaded the static data for upgrades, achievements, etc
        var script = document.createElement('script');
        script.src = BETA_MODE
                ? 'https://cdn.jsdelivr.net/gh/dfsw/Cookies@beta/Beta/data.js?v=' + Date.now()
            : 'https://cdn.jsdelivr.net/gh/dfsw/Just-Natural-Expansion@main/data.js?v=' + Date.now();
        script.onload = function() {
            // Continue initialization after data.js is loaded
            initializeMod();
        };
        script.onerror = function() {
            console.error('[JNE] Failed to load data.js from:', script.src, '- Mod initialization aborted.');
             Game.Notify('Just Natural Expansion Error', 'Could not load required files (Data). Check your network/blockers. The mod will not be loaded.', [15, 7], 30);

        };
        document.head.appendChild(script);
    }

    function initializeMod() {

    function debugLog() {
        if (!debugMode) return;
        try {
            var msg = Array.from(arguments).join(' ');
            console.log('[JNE Debug]', msg);
        } catch (e) {}
    }

    function resetUnlockStateCache() {
        modUnlockStateCache = Object.create(null);
    }

    function recalculateUpgradesOwned() {
        // Recalculate Game.UpgradesOwned to include mod upgrades
        Game.UpgradesOwned = 0;
        for (var i in Game.UpgradesById) {
            var me = Game.UpgradesById[i];
            if (me.bought && Game.CountsAsUpgradeOwned(me.pool)) {
                Game.UpgradesOwned++;
            }
        }
    }

    function applyUnlockState(upgradeName, shouldUnlock, changeList, reason) {
        var upgrade = Game.Upgrades ? Game.Upgrades[upgradeName] : null;
        if (!upgrade) {
            return false;
        }

        var targetState = shouldUnlock ? 1 : 0;
        var previousState = upgrade.unlocked ? 1 : 0;
        var hasCachedState = upgradeName in modUnlockStateCache;
        var cachedState = hasCachedState ? modUnlockStateCache[upgradeName] : null;

        // Only update if actually different
        if (targetState !== previousState) {
            upgrade.unlocked = targetState;
        }

        // Only report as changed if there's an actual state change from the cached value
        // OR if we haven't cached it yet and it's different from previous
        var changed = (!hasCachedState && targetState !== previousState) ||
                      (hasCachedState && targetState !== cachedState);

        modUnlockStateCache[upgradeName] = targetState;

        if (changed && changeList) {
            changeList.push({
                name: upgradeName,
                previous: hasCachedState ? cachedState : previousState,
                next: targetState,
                reason: reason
            });
        }

        return changed;
    }

    // Essential error logging only
    function errorLog() {
        try {
            var msg = Array.from(arguments).join(' ');
            console.error('[JNE Error]', msg);
        } catch (e) {}
    }

    // Just crash protecting other people shitty work.
    function refreshVanillaMenu() {
        if (!Game.UpdateMenu) return;
        try {
            Game.UpdateMenu();
        } catch (e) {
            errorLog('Menu refresh skipped:', e && e.message);
        }
    }

    function refreshStore() {
        Game.storeToRefresh = 1;
        Game.upgradesToRebuild = 1;
        Game.recalculateGains = 1;
        if (Game.RefreshStore) Game.RefreshStore();
        if (Game.RebuildUpgrades) Game.RebuildUpgrades();
    }

    // Modular lifetime variable capture system
    var sessionBaselines = {
        wrinklersPopped: 0,
        lanternsClicked: 0
    };

    var sessionDeltas = {
        cookieClicks: 0,
        reindeerClicked: 0,
        wrinklersPopped: 0,
        pledges: 0,
        lanternsClicked: 0
    };

    // Granular control toggles - defaults will be overridden by save data if available
    var shadowAchievementMode = true;
    var cookieAgeProgress = 0;  // Track puzzle quest progress

    var modIcon = [15, 7]; // Static mod icon
    // calc() keeps numbers under 1000: vanilla BeautifyAll turns -1632px into -1,632px (invalid CSS)
    function boxTinyIcon(x, y) {
        return '<div class="icon tinyIcon" style="vertical-align:middle;display:inline-block;background-position:calc(-' + x + ' * 48px) calc(-' + y + ' * 48px);transform:scale(0.5);margin:-16px;"></div>';
    }

    var terminalMinigameScriptUrl = BETA_MODE
        ? 'https://cdn.jsdelivr.net/gh/dfsw/Cookies@beta/Beta/minigameTerminal.js'
        : 'https://cdn.jsdelivr.net/gh/dfsw/Just-Natural-Expansion@main/minigameTerminal.js';
    var downlineMinigameScriptUrl = BETA_MODE
        ? 'https://cdn.jsdelivr.net/gh/dfsw/Cookies@beta/Beta/minigameDownline.js'
        : 'https://cdn.jsdelivr.net/gh/dfsw/Just-Natural-Expansion@main/minigameDownline.js';
    var potionsMinigameScriptUrl = BETA_MODE
        ? 'https://cdn.jsdelivr.net/gh/dfsw/Cookies@beta/Beta/minigamePotions.js'
        : 'https://cdn.jsdelivr.net/gh/dfsw/Just-Natural-Expansion@main/minigamePotions.js';
    var clonesMinigameScriptUrl = BETA_MODE
        ? 'https://cdn.jsdelivr.net/gh/dfsw/Cookies@beta/Beta/minigameClones.js'
        : 'https://cdn.jsdelivr.net/gh/dfsw/Just-Natural-Expansion@main/minigameClones.js';
    var cookieAgeScriptUrl = BETA_MODE
        ? 'https://cdn.jsdelivr.net/gh/dfsw/Cookies@beta/Beta/cookieAge.js'
        : 'https://cdn.jsdelivr.net/gh/dfsw/Cookies@main/cookieAge.js';
    var heavenlyUpgradesScriptUrl = BETA_MODE
        ? 'https://cdn.jsdelivr.net/gh/dfsw/Cookies@beta/Beta/heavenlyUpgrades.js'
        : 'https://cdn.jsdelivr.net/gh/dfsw/Just-Natural-Expansion@main/heavenlyUpgrades.js';

    // Sprite sheet is already loaded (see top of file) by the time initializeMod() runs.
    if (!Game.JNE) Game.JNE = {};
    Game.JNE.beta = BETA_MODE;
    Game.JNE.refreshStore = refreshStore;
    Game.JNE.icon = function(x, y, sheetName) {
        // Handle both calling conventions
        if (typeof x === 'object' && x !== null) {
            sheetName = x.sheetName;
            y = x.y;
            x = x.x;
        }
        var icon = [x, y, getSpriteSheet(sheetName)];

        icon._jneSheetName = sheetName;
        return icon;
    };
    window.JNE = Game.JNE;

    // special keeps vanilla from treating these as building tiers
    var JNE_TIER_NAMES = ['Sterlicious', 'Championchip', 'Gumshoechew', 'Atomalt', 'Groovium', 'Retroffee', 'Synthberry', 'Neonblast', 'Cybercandy', 'Magmallow', 'Blazium'];
    var JNE_TIER_COLORS = ['#DDEAF0', '#FFF05A', '#D8A868', '#20B8C8', '#FF1A90', '#E87038', '#FF3A90', '#20F0D8', '#A880FF', '#D81A00', '#D01078'];
    JNE_TIER_NAMES.forEach(function(name, i) {
        Game.Tiers['jne' + (i + 1)] = { name: name, color: JNE_TIER_COLORS[i], special: 1, unlock: -1, unshackleUpgrade: 'Unshackled ' + name.toLowerCase() };
    });

    function jneTierFor(threshold, base) {
        return 'jne' + Math.min(11, Math.max(1, Math.floor((threshold - base) / 50) + 2));
    }
    function addJNETierLabel(upgrade, threshold, base) {
        upgrade.tier = jneTierFor(threshold, base);
    }

var pendingTerminalMinigameSave = '';
var pendingDownlineMinigameSave = '';
var pendingPotionsMinigameSave = '';
var pendingClonesMinigameSave = '';

var cookieAgeScriptLoaded = false;
var heavenlyUpgradesScriptLoaded = false;
var modInitialized = false; // Track if mod has finished initializing
var achievementsCreated = false; // Track if achievements have been created to prevent recreation
var modSaveData = null; // Store save data for initialization
var loadFailedSave = null; // the mod save string a load choked on save() hands it back untouched until a clean load
var modLoadInvoked = false; // Track whether load() has run this session
var modUnlockStateCache = Object.create(null);
var toggleLock = false; // Prevent rapid toggle operations
var pendingSaveTimer = null; // Throttle saves
var saveCooldownMs = 3000; // Minimum delay between saves
var saveInProgress = false; // Prevent overlapping save operations
var pendingInitTimerId = null; // Track continueModInitialization setTimeout so it can be cancelled on rapid reloads
var tickerHookRegistered = false; // Prevent ticker hook from being registered more than once

function updateUnlockStatesForUpgrades(upgradeNames, enable) {
    if (!upgradeNames || !upgradeNames.length || !Game || !Game.Upgrades) {
        return;
    }
    var unlockChanged = false;
    for (var i = 0; i < upgradeNames.length; i++) {
        var upgradeName = upgradeNames[i];
        var upgrade = Game.Upgrades[upgradeName];
        if (!upgrade) {
            continue;
        }
        if (upgrade._heavenlyUpgrade) continue;
        var shouldUnlock = enable;
        if (enable && typeof upgrade.unlockCondition === 'function') {
            try {
                shouldUnlock = !!upgrade.unlockCondition();
            } catch (unlockErr) {
                shouldUnlock = false;
            }
        }
        var targetState = shouldUnlock ? 1 : 0;
        if (upgrade.unlocked !== targetState) {
            upgrade.unlocked = targetState;
            unlockChanged = true;
        }
        if (!shouldUnlock && upgrade.isInStore) {
            upgrade.isInStore = 0;
        }
    }
    if (unlockChanged) {
        Game.storeToRefresh = 1;
        Game.upgradesToRebuild = 1;
    }
}

    // Event System for Mod Integration
    function ensureEventSystem() {
        if (typeof Game === 'undefined') return false;

        // Create event system if it doesn't exist
        if (!Game.emit) {
            Game.emit = function(event, data) {
                if (this._listeners && this._listeners[event]) {
                    for (var i = 0; i < this._listeners[event].length; i++) {
                        try {
                            this._listeners[event][i](data);
                        } catch (e) {
                            console.warn('Just Natural Expansion: Event handler error:', e);
                        }
                    }
                }
            };
        }

        if (!Game.on) {
            Game.on = function(event, callback) {
                if (!this._listeners) this._listeners = {};
                if (!this._listeners[event]) this._listeners[event] = [];
                this._listeners[event].push(callback);
            };
        }

        return true;
    }

    // achievement alias mapping for renamed achievements, should all be modernized by now but keeping it around
    var achievementAliases = {
      //  "Black cat's other paw": "Find a penny, pick it up",
    };

    function requestModSave(immediate) {
        try {
            if (Game.JNE.isLoadingFromSave) {
                debugLog('requestModSave: Blocked save during initialization - data still being restored');
                return;
            }

            // Validate game state before attempting save
            if (!Game || !Game.WriteSave || typeof Game.WriteSave !== 'function') {
                return;
            }

            // Prevent overlapping save operations
            if (saveInProgress) {
                if (!immediate && !pendingSaveTimer) {
                    pendingSaveTimer = setTimeout(function() {
                        pendingSaveTimer = null;
                        requestModSave(false);
                    }, saveCooldownMs);
                }
                return;
            }

            if (immediate) {
                // Clear any pending delayed save
                if (pendingSaveTimer) {
                    clearTimeout(pendingSaveTimer);
                    pendingSaveTimer = null;
                }

                saveInProgress = true;
                try {
                    // Save heavenly upgrades data before main save
                    if (Game.JNE && typeof window.saveHeavenlyUpgradesData === 'function') {
                        window.saveHeavenlyUpgradesData();
                    }
                    Game.WriteSave();
                } catch (saveError) {
                } finally {
                    saveInProgress = false;
                }
                return;
            }

            // Throttled save: ignore if already scheduled
            if (pendingSaveTimer) {
                return;
            }

            // Schedule throttled save
            pendingSaveTimer = setTimeout(function() {
                pendingSaveTimer = null;

                // Double-check game state before executing
                if (!Game || !Game.WriteSave) {
                    saveInProgress = false;
                    return;
                }

                saveInProgress = true;
                try {
                    // Save heavenly upgrades data before main save
                    if (Game.JNE && typeof window.saveHeavenlyUpgradesData === 'function') {
                        window.saveHeavenlyUpgradesData();
                    }
                    Game.WriteSave();
                } catch (saveError) {
                } finally {
                    saveInProgress = false;
                }
            }, saveCooldownMs);


        } catch (e) {
            console.error('[Save] requestModSave error:', e);
            saveInProgress = false;
            if (pendingSaveTimer) {
                clearTimeout(pendingSaveTimer);
                pendingSaveTimer = null;
            }
        }
    }

    // Reset all mod data on every load - let save file restore what should persist

    // Lifetime tracking variables (persist across ascensions)
    var lifetimeData = {
        reindeerClicked: 0,
        stockMarketAssets: 0,
        shinyWrinklersPopped: 0,
        clicklersPopped: 0,
        wrathCookiesClicked: 0,
        totalCookieClicks: 0,
        wrinklersPopped: 0,
        elderCovenantToggles: 0,
        pledges: 0,
        cookieFishCaught: 0,
        lastGardenSacrificeTime: 0,
        godUsageTime: {}, // Track cumulative time each god is slotted across all ascensions
        lanternsClicked: 0,
        turkeysCaught: 0,
        zodiacVisited: '000000000000' // one char per zodiac animal
    };

    // Per-ascension tracking variables (reset on ascension)
    var modTracking = {
        shinyWrinklersPopped: 0,
        previousWrinklerStates: {},
        templeSwapsTotal: 0,
        soilChangesTotal: 0,
        pledges: 0,
        reindeerClicked: 0,
        cookieClicks: 0,
        previousTempleSwaps: 0,
        previousSoilType: null,
        spellCastTimes: [], // Track spell cast timestamps for Spell Slinger achievement
        bankSextupledByWrinkler: false,
        godUsageTime: {}, // Track cumulative time each god is slotted (milliseconds)
        currentSlottedGods: {}, // Track currently slotted gods with their slot start timestamps
        lanternsClicked: 0, // Lanterns clicked this ascension
        turkeysCaught: 0, // Turkeys caught this ascension
        currentZodiacStartTime: 0 // Date when current season started
    };

    // Mod settings for menu system
    var modSettings = {
        shadowAchievements: true,
        enableCookieUpgrades: false,
        enableBuildingUpgrades: false,
        enableKittenUpgrades: false,
        enableMinigames: false,
        enableCookieAge: false,
        cookieAgeProgress: 0, // puzzle progress
        enableHeavenlyUpgrades: false,
        enableExtraSeasons: false,
        hasMadeInitialChoice: false, // Track if user has made their initial leaderboard choice
        permanentSlotBackup: {},
        cpsDisplayUnit: 'seconds', // 'seconds', 'minutes', 'hours', or 'days'
        enableExtraStatItems: false, // Show extra stat tracking items
        megaClickPopups: true, // Show the Mega Click Bonus popup
        clonesHighContrast: false // Clone Escape hover highlight in a color-blind friendly orange
    };

    // Expose globally
    window.modSettings = modSettings;

    // Current run tracking variables (reset on ascension)
    var currentRunData = {
        maxCombinedTotal: 0
    };


    function initializeSessionBaselines() {
        if (!Game.JNE) Game.JNE = {};
        Game.JNE.bingoJackpotWins = Game.JNE.bingoJackpotWins || 0;
        Game.JNE.cookieFishCaught = Game.JNE.cookieFishCaught || 0;
        sessionBaselines.wrinklersPopped = Game.wrinklersPopped || 0;
        Object.keys(sessionDeltas).forEach(key => sessionDeltas[key] = 0);
    }

    // moves the run counters into lifetime (source zeroed as it folds), so a reset that never runs cannot count them twice
    function foldRunCounters() {
        lifetimeData.totalCookieClicks = (lifetimeData.totalCookieClicks || 0) + (Game.cookieClicks || 0);
        lifetimeData.reindeerClicked = (lifetimeData.reindeerClicked || 0) + (Game.reindeerClicked || 0);
        lifetimeData.pledges = (lifetimeData.pledges || 0) + (Game.pledges || 0);
        lifetimeData.wrinklersPopped = (lifetimeData.wrinklersPopped || 0) + (Game.wrinklersPopped || 0);
        Game.cookieClicks = 0; Game.reindeerClicked = 0; Game.pledges = 0; Game.wrinklersPopped = 0;
        captureLifetimeData();
    }

    // session values are zeroed as they fold, so a second fold adds nothing
    function captureLifetimeData() {
        var currentCookieFish = (Game.JNE && Game.JNE.cookieFishCaught) ? Game.JNE.cookieFishCaught : 0;
        lifetimeData.cookieFishCaught = (lifetimeData.cookieFishCaught || 0) + currentCookieFish;
        if (Game.JNE) Game.JNE.cookieFishCaught = 0;
        var currentBingoJackpots = (Game.JNE && Game.JNE.bingoJackpotWins) ? Game.JNE.bingoJackpotWins : 0;
        lifetimeData.bingoJackpotWins = (lifetimeData.bingoJackpotWins || 0) + currentBingoJackpots;
        if (Game.JNE) Game.JNE.bingoJackpotWins = 0;
        lifetimeData.lanternsClicked = (lifetimeData.lanternsClicked || 0) + (modTracking.lanternsClicked || 0);
        modTracking.lanternsClicked = 0;
        lifetimeData.turkeysCaught = (lifetimeData.turkeysCaught || 0) + (modTracking.turkeysCaught || 0);
        modTracking.turkeysCaught = 0;
    }

    function handleReincarnate() {
        lifetimeData.lastGardenSacrificeTime = 0;
        currentRunData.maxCombinedTotal = 0;
        modTracking.templeSwapsTotal = 0;
        modTracking.soilChangesTotal = 0;
        modTracking.previousSoilType = null;

        // Reset big cookie to default on  ascension
        Game.cookieImageType = 0;
        if (Game.Loader && Game.Loader.Replace) Game.Loader.Replace('perfectCookie.png', 'perfectCookie.png');

        // Reset wrinkler tracking data to prevent achievements from triggering based on previous run's data
        modTracking.previousWrinklerStates = {};
        modTracking.bankSextupledByWrinkler = false;

        // reset session deltas so achievements don't trigger on previous run's data
        Object.keys(sessionDeltas).forEach(key => sessionDeltas[key] = 0);

        // Reset upgrades to unpurchased state for ascension, Achievements remain won
        var modUpgradeNames = getModUpgradeNames();

        // Build set of upgrade IDs that are in permanent slots
        var permanentUpgradeIds = {};
        if (Game.permanentUpgrades) {
            for (var i = 0; i < Game.permanentUpgrades.length; i++) {
                if (Game.permanentUpgrades[i] !== -1) {
                    permanentUpgradeIds[Game.permanentUpgrades[i]] = true;
                }
            }
        }

        modUpgradeNames.forEach(name => {
            if (Game.Upgrades[name]) {
                var upgrade = Game.Upgrades[name];
                if (upgrade.pool === 'prestige') return;
                // Don't reset bought status for upgrades in permanent slots
                var isInPermanentSlot = permanentUpgradeIds[upgrade.id];
                if (!isInPermanentSlot) {
                    upgrade.bought = 0;
                }
            }
        });

        resetUnlockStateCache();

        // refresh CM's cache after ascension reset
        setTimeout(function() {
            if (typeof CM !== 'undefined' && CM.Sim && typeof CM.Sim.CopyData === 'function') {
                try {
                    CM.Sim.CopyData();
                } catch (e) {
                    // Silent fail - CookieMonster may not be loaded
                }
            }
        }, 100);
    }

    // Handle reset - clear data on full reset
    function handleReset(hard) {
        handlePuzzleModeReset(hard);
        if (!Game.OnAscend || Game.OnAscend === 0) {
            // full reset - clear mod save data to prevent cross-contamination
            modSaveData = null;
            loadFailedSave = null; // a deliberate wipe has to reach the save, even after a failed load
            carriedSaveIds = { a: [], u: [], cu: [] };
            if (Game.JNE) Game.JNE.cookieAgeSavedData = null;
            if (window.CookieAge && window.CookieAge.resetData) window.CookieAge.resetData();
            debugLog('handleReset: cleared modSaveData to prevent cross-contamination');

            // Reset lifetime data
            lifetimeData = {
                reindeerClicked: 0,
                stockMarketAssets: 0,
                shinyWrinklersPopped: 0,
                clicklersPopped: 0,
                wrathCookiesClicked: 0,
                totalCookieClicks: 0,
                wrinklersPopped: 0,
                elderCovenantToggles: 0,
                pledges: 0,
                cookieFishCaught: 0,
                bingoJackpotWins: 0,
                lastGardenSacrificeTime: 0,
                godUsageTime: {},
                lanternsClicked: 0,
                turkeysCaught: 0,
                zodiacVisited: '000000000000'
            };
            window.JNE_lifetimeData = lifetimeData;

            // Reset achievements to unwon state - only for genuine user resets
            modAchievementNames.forEach(name => {
                if (Game.Achievements[name]) {
                    Game.Achievements[name].won = 0;
                    Game.Achievements[name]._restoredFromSave = false;
                }
            });

            // Reset upgrades to unpurchased state
            var modUpgradeNames = getModUpgradeNames();
            modUpgradeNames.forEach(name => {
                if (Game.Upgrades[name]) {
                    Game.Upgrades[name].bought = 0;
                }
            });

            modPermanentSlotBackup = {};
            slotRestoreUnresolved = {};
            window.jneModPermanentSlotBackup = modPermanentSlotBackup;
            modSettings.permanentSlotBackup = {};
            // session counters live outside lifetimeData, so a wipe has to clear them too
            if (Game.JNE) { Game.JNE.cookieFishCaught = 0; Game.JNE.bingoJackpotWins = 0; }
            modTracking.lanternsClicked = 0;
            modTracking.turkeysCaught = 0;

            resetUnlockStateCache();

            // refresh CM's cache after full reset
            setTimeout(function() {
                if (typeof CM !== 'undefined' && CM.Sim && typeof CM.Sim.CopyData === 'function') {
                    try {
                        CM.Sim.CopyData();
                    } catch (e) {
                    }
                }
            }, 100);

        } else {
            // Don't call initializeSessionBaselines here - it's called during reincarnation when Game values are already 0
        }
    }

    function getLifetimeReindeer() {
        return (Game.reindeerClicked || 0) + lifetimeData.reindeerClicked;
    }

    function getLifetimeLanterns() {
        return (modTracking.lanternsClicked || 0) + (lifetimeData.lanternsClicked || 0);
    }

    function getLifetimeTurkeys() {
        return (modTracking.turkeysCaught || 0) + (lifetimeData.turkeysCaught || 0);
    }

    function getZodiacVisitCount() {
        var bits = lifetimeData.zodiacVisited || '000000000000';
        var count = 0;
        for (var i = 0; i < bits.length; i++) {
            if (bits[i] === '1') count++;
        }
        return count;
    }

    var lunarZodiacOrder = ['Rat','Ox','Tiger','Rabbit','Dragon','Snake','Horse','Sheep','Monkey','Rooster','Dog','Pig'];
    function getZodiacIndex(animal) {
        return lunarZodiacOrder.indexOf(animal);
    }

    // Mark a zodiac as visited in the bitmask
    function markZodiacVisited(animal) {
        var idx = getZodiacIndex(animal);
        if (idx < 0) return;
        var bits = (lifetimeData.zodiacVisited || '000000000000').split('');
        bits[idx] = '1';
        lifetimeData.zodiacVisited = bits.join('');
    }

    function getLifetimeStockMarketAssets() {
        var currentAssets = 0;
        if (Game.Objects['Bank'] && Game.Objects['Bank'].minigame) {
            currentAssets = Game.Objects['Bank'].minigame.profit || 0;
        }
        return currentAssets + lifetimeData.stockMarketAssets;
    }

    function getLifetimeShinyWrinklers() {
        return lifetimeData.shinyWrinklersPopped || 0;
    }

    function getLifetimeClicklers() {
        return lifetimeData.clicklersPopped || 0;
    }

    function getLifetimeWrathCookies() {
        return lifetimeData.wrathCookiesClicked || 0;
    }

    function getLifetimeCookieClicks() {
        return (Game.cookieClicks || 0) + lifetimeData.totalCookieClicks;
    }

    function getLifetimeWrinklers() {
        return (Game.wrinklersPopped || 0) + (lifetimeData.wrinklersPopped || 0);
    }

    function getLifetimePledges() {
        return (Game.pledges || 0) + lifetimeData.pledges + lifetimeData.elderCovenantToggles;
    }

    function getLifetimeCookieFish() {
        var currentSession = (Game.JNE && Game.JNE.cookieFishCaught) ? Game.JNE.cookieFishCaught : 0;
        return currentSession + (lifetimeData.cookieFishCaught || 0);
    }

    function getLifetimeBingoJackpotWins() {
        var currentSession = (Game.JNE && Game.JNE.bingoJackpotWins) ? Game.JNE.bingoJackpotWins : 0;
        return currentSession + (lifetimeData.bingoJackpotWins || 0);
    }

    function getBuildingsSoldTotal() {
        var buildingsSoldTotal = 0;
        for (var buildingName in Game.Objects) {
            var building = Game.Objects[buildingName];
            var bought = (building && building.bought) || 0;
            var amount = (building && building.amount) || 0;
            var sold = bought - amount;
            buildingsSoldTotal += Math.max(0, sold);
        }
        return buildingsSoldTotal;
    }

    // Exact building counts for "The Final Countdown" main and alt
    var FINAL_COUNTDOWN_REQUIRED_COUNTS = {'Cursor': 20, 'Grandma': 19, 'Farm': 18, 'Mine': 17, 'Factory': 16, 'Bank': 15, 'Temple': 14, 'Wizard tower': 13, 'Shipment': 12, 'Alchemy lab': 11, 'Portal': 10, 'Time machine': 9, 'Antimatter condenser': 8, 'Prism': 7, 'Chancemaker': 6, 'Fractal engine': 5, 'Javascript console': 4, 'Idleverse': 3, 'Cortex baker': 2, 'You': 1};
    var FINAL_COUNTDOWN_REQUIRED_COUNTS_ALT = {'Cursor': 15, 'Grandma': 14, 'Farm': 13, 'Mine': 12, 'Factory': 11, 'Bank': 10, 'Temple': 9, 'Wizard tower': 8, 'Shipment': 7, 'Alchemy lab': 6, 'Portal': 5, 'Time machine': 4, 'Antimatter condenser': 3, 'Prism': 2, 'Chancemaker': 1, 'Fractal engine': 0, 'Javascript console': 0, 'Idleverse': 0, 'Cortex baker': 0, 'You': 0};
    function checkFinalCountdownAchievement() {
        var allBuildingsCorrect = true;
        for (var buildingName in FINAL_COUNTDOWN_REQUIRED_COUNTS) {
            var building = Game.Objects[buildingName];
            if (!building || building.amount !== FINAL_COUNTDOWN_REQUIRED_COUNTS[buildingName]) {
                allBuildingsCorrect = false;
                break;
            }
        }
        if (allBuildingsCorrect) return true;

        allBuildingsCorrect = true;
        for (var buildingName in FINAL_COUNTDOWN_REQUIRED_COUNTS_ALT) {
            var building = Game.Objects[buildingName];
            if (!building || building.amount !== FINAL_COUNTDOWN_REQUIRED_COUNTS_ALT[buildingName]) {
                allBuildingsCorrect = false;
                break;
            }
        }
        return allBuildingsCorrect;
    }

    // ===== MENU SYSTEM FUNCTIONS =====

    function updateMenuButtons() {
        let buttons = document.querySelectorAll('#just-natural-expansion-settings .option');
        buttons.forEach(button => {
            let settingName = '';
            if (button.id === 'toggle-shadow-achievements') settingName = 'shadowAchievements';
            else if (button.id === 'toggle-cookie-upgrades') settingName = 'enableCookieUpgrades';
            else if (button.id === 'toggle-building-upgrades') settingName = 'enableBuildingUpgrades';
            else if (button.id === 'toggle-kitten-upgrades') settingName = 'enableKittenUpgrades';
            else if (button.id === 'toggle-heavenly-upgrades') settingName = 'enableHeavenlyUpgrades';
            else if (button.id === 'toggle-minigames') settingName = 'enableMinigames';
            else if (button.id === 'toggle-extra-seasons') settingName = 'enableExtraSeasons';
            else if (button.id === 'toggle-cookie-age') settingName = 'enableCookieAge';

            if (settingName) {
                let buttonText = '';
                let isEnabled = false;

                switch(settingName) {
                    case 'shadowAchievements':
                        isEnabled = shadowAchievementMode;
                        buttonText = `Shadow Achievements<br><b style="font-size:12px;">${isEnabled ? 'ON' : 'OFF'}</b>`;
                        break;
                    case 'enableCookieUpgrades':
                        isEnabled = !!modSettings.enableCookieUpgrades;
                        buttonText = `Cookie Upgrades<br><b style="font-size:12px;">${isEnabled ? 'ON' : 'OFF'}</b>`;
                        break;
                    case 'enableBuildingUpgrades':
                        isEnabled = !!modSettings.enableBuildingUpgrades;
                        buttonText = `Building Upgrades<br><b style="font-size:12px;">${isEnabled ? 'ON' : 'OFF'}</b>`;
                        break;
                    case 'enableKittenUpgrades':
                        isEnabled = !!modSettings.enableKittenUpgrades;
                        buttonText = `Kitten Upgrades<br><b style="font-size:12px;">${isEnabled ? 'ON' : 'OFF'}</b>`;
                        break;
                    case 'enableHeavenlyUpgrades':
                        isEnabled = !!modSettings.enableHeavenlyUpgrades;
                        buttonText = `Heavenly Upgrades<br><b style="font-size:12px;">${isEnabled ? 'ON' : 'OFF'}</b>`;
                        break;
                    case 'enableMinigames':
                        isEnabled = !!modSettings.enableMinigames;
                        buttonText = `Minigames<br><b style="font-size:12px;">${isEnabled ? 'ON' : 'OFF'}</b>`;
                        break;
                    case 'enableCookieAge':
                        isEnabled = !!modSettings.enableCookieAge;
                        buttonText = `Mysteries of the Cookie<br><b style="font-size:12px;">${isEnabled ? 'ON' : 'OFF'}</b>`;
                        break;
                    case 'enableExtraSeasons':
                        isEnabled = !!modSettings.enableExtraSeasons;
                        buttonText = `Extra Seasons<br><b style="font-size:12px;">${isEnabled ? 'ON' : 'OFF'}</b>`;
                        break;
                }
                button.innerHTML = buttonText;
                button.style.color = isEnabled ? 'lime' : 'red';
            }
        });
    }

    // Toggle setting function
    function toggleSetting(settingName) {
        if (toggleLock) {
        }
        toggleLock = true;
        // Cookie Age is not available during Accomplishmint
        if (settingName === 'enableCookieAge' && accomplishmintActive) {
            toggleLock = false;
            Game.Prompt('<id AccomplishmintNoCookieAge><h3>Mysteries of the Cookie Age</h3><div class="block">Cookie Age is <b>not available</b> during Accomplishmint mode.</div>', ['Okay']);
            return;
        }

        // Map setting names to actual variables
        let targetVariable = null;
        switch(settingName) {
            case 'shadowAchievements':
                targetVariable = 'shadowAchievementMode';
                break;
            case 'enableCookieUpgrades':
                targetVariable = 'enableCookieUpgrades';
                break;
            case 'enableBuildingUpgrades':
                targetVariable = 'enableBuildingUpgrades';
                break;
            case 'enableKittenUpgrades':
                targetVariable = 'enableKittenUpgrades';
                break;
            case 'enableHeavenlyUpgrades':
                targetVariable = 'enableHeavenlyUpgrades';
                break;
            case 'enableMinigames':
                targetVariable = 'enableMinigames';
                break;
            case 'enableCookieAge':
                targetVariable = 'enableCookieAge';
                break;
            case 'enableExtraSeasons':
                targetVariable = 'enableExtraSeasons';
                break;
            default:
                targetVariable = settingName;
        }

        // Determine what the new state will be
        let newState = false;
        if (targetVariable === 'shadowAchievementMode') {
            newState = !shadowAchievementMode;
        } else if (targetVariable && Object.prototype.hasOwnProperty.call(modSettings, targetVariable)) {
            newState = !modSettings[targetVariable];
        }


        // Determine competition-mode transition
        const wasInCompetitionMode = shadowAchievementMode && !modSettings.enableCookieUpgrades && !modSettings.enableBuildingUpgrades && !modSettings.enableKittenUpgrades && !modSettings.enableMinigames && !modSettings.enableHeavenlyUpgrades;
        let willExitCompetitionMode = false;
        if (settingName === 'shadowAchievements') {
            willExitCompetitionMode = wasInCompetitionMode && newState === false;
        } else if (settingName === 'enableCookieUpgrades' || settingName === 'enableBuildingUpgrades' || settingName === 'enableKittenUpgrades' || settingName === 'enableMinigames' || settingName === 'enableHeavenlyUpgrades') {
            willExitCompetitionMode = wasInCompetitionMode && newState === true;
        }

        var performToggle = function(targetSettingName, state) {
            if (targetSettingName === 'enableCookieAge') {
                applyCookieAgeChange(state, true);
            } else if (targetSettingName === 'enableCookieUpgrades' || targetSettingName === 'enableBuildingUpgrades' || targetSettingName === 'enableKittenUpgrades' || targetSettingName === 'enableMinigames') {
                applyUpgradeChange(targetSettingName, state);
            } else if (targetSettingName === 'enableHeavenlyUpgrades') {
                applyHeavenlyUpgradesChange(state, true);
            } else if (targetSettingName === 'enableExtraSeasons') {
                applyExtraSeasonsChange(state);
            } else if (targetSettingName === 'shadowAchievements') {
                applyShadowAchievementChange(state);
            } else {
                applySettingChange(targetSettingName, state);
            }
        };

        // Show confirmation prompt only when leaving competition mode
        let message = '';
        let callback = '';

        if (settingName === 'shadowAchievements' && willExitCompetitionMode) {
            if (newState) {
                message = 'Enable shadow achievements?<br><small>All mod achievements will be moved to the shadow pool and will no longer grant milk or affect gameplay.</small>';
                callback = function() { performToggle('shadowAchievements', true); };
            } else {
                message = 'Disable shadow achievements?<br><small>All mod achievements will be moved to the normal pool and will grant milk and affect gameplay. This will award the "Beyond the Leaderboard" shadow achievement to indicate you have left competition mode.</small>';
                callback = function() { performToggle('shadowAchievements', false); };
            }
        } else if ((settingName === 'enableCookieUpgrades' || settingName === 'enableBuildingUpgrades' || settingName === 'enableKittenUpgrades' || settingName === 'enableMinigames' || settingName === 'enableHeavenlyUpgrades') && willExitCompetitionMode) {
            let upgradeType = settingName.replace('enable', '').replace('Upgrades', '');
            if (newState) {
                message = 'Enable ' + upgradeType + ' upgrades?<br><small>These upgrades will be added to the game and may affect your CpS and gameplay. This will award the "Beyond the Leaderboard" shadow achievement to indicate you have left competition mode.</small>';
                callback = function() { performToggle(settingName, true); };
            } else {
                message = 'Disable ' + upgradeType + ' upgrades?<br><small>These upgrades will be removed from the game. Their purchase state will be remembered and will restore when turned back on.</small>';
                callback = function() { performToggle(settingName, false); };
            }
        }

        if (message && callback) {
            // Check if "Beyond the leaderboard" has been won - if so, no need for warnings
            if (Game.Achievements['Beyond the Leaderboard'] && Game.Achievements['Beyond the Leaderboard'].won) {
                callback();
            } else {
                applySettingChange(settingName, newState);
            }
        } else {
            performToggle(settingName, newState);
        }
    }

    function playToggleSound(isEnabled) {
        if (typeof PlaySound === 'function' && Game.onMenu === 'prefs') {
            PlaySound(isEnabled ? 'snd/tick.mp3' : 'snd/tickOff.mp3');
        }
    }

    window.applyShadowAchievementChange = function(enabled) {

        try {
        shadowAchievementMode = enabled;
        modSettings.shadowAchievements = enabled;

        playToggleSound(enabled);

        if (Game.JNE) {
            Game.JNE.shadowAchievementMode = shadowAchievementMode;
        }

        updateAchievementPools();

        // shadow achievements setting
        if (!enabled) {
            if (!accomplishmintInEffect() && Game.Achievements['Beyond the Leaderboard'] && !Game.Achievements['Beyond the Leaderboard'].won) {
                Game.Win('Beyond the Leaderboard');
            }
        }

        checkAndMarkBeyondTheLeaderboard();

        // Force the vanilla game to recalculate AchievementsOwned based on new pool assignments
        if (Game.Achievements) {
            var newAchievementsOwned = 0;
            for (var achName in Game.Achievements) {
                var ach = Game.Achievements[achName];
                if (ach && ach.won && ach.pool !== 'shadow') {
                    newAchievementsOwned++;
                }
            }
            Game.AchievementsOwned = newAchievementsOwned;
        }

        // Force the game to recalculate gains to update milk progress and kitten bonuses
        Game.CalculateGains();


            setTimeout(() => {
        updateMenuButtons();
                validateToggleButtonState('shadowAchievements', enabled);
            }, 50);

            // Save settings (throttled)
            requestModSave(false);

        } catch (error) {
            console.error('[Toggle] Error in applyShadowAchievementChange:', error);
        } finally {
            // Release lock after operation completes
            toggleLock = false;
        }
    }

    window.applyUpgradeChange = function(settingName, enabled) {

        try {
        if (settingName === 'enableMinigames') {
            modSettings.enableMinigames = enabled;
            if (!Game.JNE) Game.JNE = {};
            Game.JNE.enableMinigames = enabled;
            Game.JNE.enableJSMiniGame = enabled;
            Game.JNE.enableDownlineMinigame = enabled;
            Game.JNE.enablePotionsMinigame = enabled;
            Game.JNE.enableClonesMinigame = enabled;

            minigameConfigs.forEach(function(cfg) {
                if (enabled) {
                    _enableMinigame(cfg);
                } else {
                    _disableMinigame(cfg);
                    var b = Game.Objects && Game.Objects[cfg.buildingName];
                    if (b) {
                        if (b.minigame && typeof b.minigame.removeAchievements === 'function') {
                            b.minigame.removeAchievements();
                        } else if (cfg.removeAchievementsKey && typeof window[cfg.removeAchievementsKey] === 'function') {
                            window[cfg.removeAchievementsKey]();
                        }
                    }
                    _syncMinigame(cfg);
                }
            });

            syncAllMinigames(enabled);

            // only when disabling
            if (!enabled) {
                if (Game.Achievements) {
                    var newAchievementsOwned = 0;
                    for (var achName in Game.Achievements) {
                        var ach = Game.Achievements[achName];
                        if (ach && ach.won && ach.pool !== 'shadow') {
                            newAchievementsOwned++;
                        }
                    }
                    Game.AchievementsOwned = newAchievementsOwned;
                }
            }
        } else {
            modSettings[settingName] = enabled;
        }

        playToggleSound(enabled);

        // save current upgrade states first, preserve any purchases since last save
        var modUpgradeNames = getModUpgradeNames();
        if (!modSaveData) {
            modSaveData = { upgrades: {} };
        }
        if (!modSaveData.upgrades) {
            modSaveData.upgrades = {};
        }

        // Snapshot purchases so we can restore them post-recreate
        for (var i = 0; i < modUpgradeNames.length; i++) {
            var upgradeName = modUpgradeNames[i];
            if (Game.Upgrades[upgradeName]) {
                var currentBought = Game.Upgrades[upgradeName].bought || 0;
                modSaveData.upgrades[upgradeName] = { bought: currentBought, unlocked: Game.Upgrades[upgradeName].unlocked ? 1 : 0 };
            }
        }

        // Use full rebuild to ensure deterministic CPS
        recreateUpgradesFromSaveOnly();

        // Recalculate Game.UpgradesOwned to include mod upgrades
        recalculateUpgradesOwned();

        // custom building multipliers, only if building upgrades enabled
        if (modSettings.enableBuildingUpgrades) {
            setupBuildingUpgradeMultipliers();
        }

        // unlock states for all enabled upgrade categories, for immediate store visibility
        // coupons have no unlockCondition, so they keep their found state from the save instead
        var couponNames = COUPONS.map(function(c) { return c[0]; });
        var allModNames = getModUpgradeNames().filter(function(n) { return couponNames.indexOf(n) < 0; });
        updateUnlockStatesForUpgrades(allModNames, true);
        couponNames.forEach(function(n) {
            var cu = Game.Upgrades[n], sv = modSaveData.upgrades[n];
            if (cu) cu.unlocked = (cu.bought || (sv && sv.unlocked)) ? 1 : 0;
        });

        // Force immediate recalculation
        if (Game.CalculateGains) { Game.CalculateGains(); }
        if (Game.recalculateGains) { Game.recalculateGains = 1; }

        refreshStore();
        refreshVanillaMenu();

        checkAndMarkBeyondTheLeaderboard();

        setTimeout(() => {updateMenuButtons(); validateToggleButtonState(settingName, enabled);}, 150);

        // Save after refresh (throttled through centralized system)
        requestModSave(false);

        } catch (error) {
            console.error('Toggle error in applyUpgradeChange:', error);
        } finally {
            // Release lock after all operations complete
        setTimeout(() => {
                toggleLock = false;

            }, 250);
        }
    }

    function loadCookieAgeScript() {
        // already loaded, resolve immediately
        if (window.CookieAge) {
            cookieAgeScriptLoaded = true;
            return Promise.resolve();
        }

        var cookieAgeScriptUrlWithCache = cookieAgeScriptUrl + '?v=' + Date.now();
        var existingScript = document.querySelector('script[src*="' + cookieAgeScriptUrl + '"]');
        if (existingScript) {
            // Script tag exists, wait for it to load
            return new Promise(function(resolve, reject) {
                var checkInterval = setInterval(function() {
                    if (window.CookieAge) {
                        clearInterval(checkInterval);
                        cookieAgeScriptLoaded = true;
                        resolve();
                    }
                }, 100);

                // Timeout after 30 seconds
                setTimeout(function() {
                    clearInterval(checkInterval);
                    if (!window.CookieAge) {
                        reject(new Error('CookieAge script loading timeout'));
                    }
                }, 30000);

                // Also check on script load event
                existingScript.addEventListener('load', function() {
                    clearInterval(checkInterval);
                    if (window.CookieAge) {
                        cookieAgeScriptLoaded = true;
                        resolve();
                    } else {
                        reject(new Error('CookieAge script loaded but window.CookieAge not available'));
                    }
                });

                existingScript.addEventListener('error', function() {
                    clearInterval(checkInterval);
                    reject(new Error('Failed to load CookieAge script'));
                });
            });
        }

        // Create and load the script
        return new Promise(function(resolve, reject) {
            var script = document.createElement('script');
            script.src = cookieAgeScriptUrlWithCache;
            script.async = true;

            script.onload = function() {
                // Wait for window.CookieAge to be available
                var checkInterval = setInterval(function() {
                    if (window.CookieAge) {
                        clearInterval(checkInterval);
                        cookieAgeScriptLoaded = true;
                        resolve();
                    }
                }, 100);

                // Timeout after 10 seconds
                setTimeout(function() {
                    clearInterval(checkInterval);
                    if (!window.CookieAge) {
                        cookieAgeScriptLoaded = false;
                        reject(new Error('CookieAge script loaded but window.CookieAge not available'));
                    }
                }, 10000);
            };

            script.onerror = function() {
                cookieAgeScriptLoaded = false;
                reject(new Error('Failed to load CookieAge script from CDN'));
            };

            document.head.appendChild(script);
        });
    }

    window.applyCookieAgeChange = function(enabled, isManualToggle) {
        var asyncLockHandled = false; // Track if lock will be released by async callback

        try {
            modSettings.enableCookieAge = enabled;

            playToggleSound(enabled);

            if (Game.JNE) {
                Game.JNE.enableCookieAge = enabled;
                // Only clear the save flag if this is actually a manual toggle
                if (isManualToggle) {
                    Game.JNE.enableCookieAgeFromSave = false;
                }
            }

            // Apply changes to the game
            if (enabled) {
                // enable Cookie Age after script loads
                var enableCookieAgeAfterLoad = function() {
                    // Enable Cookie Age mod functionality (never plays audio)
                    if (window.CookieAge && window.CookieAge.enable) {
                        window.CookieAge.enable();
                    }
                    if (isManualToggle && window.CookieAge && typeof window.CookieAge.getMissingPuzzleCompletionRequirements === 'function') {
                    try {
                        var missingRequirements = window.CookieAge.getMissingPuzzleCompletionRequirements();
                        if (missingRequirements && missingRequirements.length && Game.Prompt) {
                            var missingBuildings = [];
                            var missingProgress = [];
                            var missingUpgrades = [];
                            var missingSystem = [];
                            var missingOther = [];

                            for (var idx = 0; idx < missingRequirements.length; idx++) {
                                var requirement = missingRequirements[idx];
                                if (!requirement) continue;
                                var type = requirement.type || 'other';
                                var label = requirement.label || requirement;

                                switch (type) {
                                    case 'building':
                                        missingBuildings.push(label);
                                        break;
                                    case 'progress':
                                        missingProgress.push(label);
                                        break;
                                    case 'upgrade':
                                        missingUpgrades.push(label);
                                        break;
                                    case 'system':
                                        missingSystem.push(label);
                                        break;
                                    default:
                                        missingOther.push(label);
                                        break;
                                }
                            }

                            var promptHtml = '<id CookieAgeRequirements><h3>More Progress Needed</h3>' +
                                '<div class="block">You can activate the Mysteries of the Cookie, but you are not yet far enough into the game to complete every puzzle.</div>' +
                                '<div class="line"></div><div class="block"><b>You are missing the following necessary milestones</b></div>';

                            if (missingBuildings.length) {
                                promptHtml += '<div class="line"></div><div class="block"><b>Building levels required:</b>';
                                for (var b = 0; b < missingBuildings.length; b++) {
                                    promptHtml += '<div>&bull; ' + missingBuildings[b] + '</div>';
                                }
                                promptHtml += '</div>';
                            }

                            if (missingProgress.length) {
                                promptHtml += '<div class="line"></div><div class="block"><b>Cookie milestone:</b>';
                                for (var p = 0; p < missingProgress.length; p++) {
                                    promptHtml += '<div>&bull; ' + missingProgress[p] + '</div>';
                                }
                                promptHtml += '</div>';
                            }

                            if (missingUpgrades.length) {
                                promptHtml += '<div class="line"></div><div class="block"><b>The following Heavenly upgrades are required:</b>';
                                for (var u = 0; u < missingUpgrades.length; u++) {
                                    promptHtml += '<div>&bull; ' + missingUpgrades[u] + '</div>';
                                }
                                promptHtml += '</div>';
                            }

                            if (missingSystem.length) {
                                promptHtml += '<div class="line"></div><div class="block">' + missingSystem.join('<br>') + '</div>';
                            }

                            if (missingOther.length) {
                                promptHtml += '<div class="line"></div><div class="block">';
                                for (var o = 0; o < missingOther.length; o++) {
                                    promptHtml += '<div>&bull; ' + missingOther[o] + '</div>';
                                }
                                promptHtml += '</div>';
                            }

                            Game.Prompt(promptHtml, [[loc('Understood'), 0]]);
                        }
                    } catch (requirementError) {
                        // Silently ignore requirement prompt errors to avoid blocking the toggle
                    }
                }
                // If we have deferred Cookie Age save data, apply it now
                try {
                    if (Game.JNE && Game.JNE.cookieAgeSavedData && window.CookieAge && window.CookieAge.applySaveData) {
                        window.CookieAge.applySaveData(Game.JNE.cookieAgeSavedData);
                        Game.JNE.cookieAgeSavedData = null;
                    }
                } catch (_) {}

                //play welcome audio if this is a manual toggle
                if (isManualToggle && window.CookieAge && window.CookieAge.playWelcomeAudio) {
                    setTimeout(function() {
                        window.CookieAge.playWelcomeAudio();
                    }, 100);
                }

                // Force recalculate AchievementsOwned
                if (Game.Achievements) {
                    var newAchievementsOwned = 0;
                    for (var achName in Game.Achievements) {
                        var ach = Game.Achievements[achName];
                        if (ach && ach.won && ach.pool !== 'shadow') {
                            newAchievementsOwned++;
                        }
                    }
                    Game.AchievementsOwned = newAchievementsOwned;
                }

                // Force the game to recalculate gains to update milk progress and kitten bonuses
                 Game.CalculateGains();

                };

                if (!window.CookieAge || !cookieAgeScriptLoaded) {
                    // Load script from CDN
                    loadCookieAgeScript()
                        .then(function() {
                            // Script loaded successfully, enable Cookie Age
                            enableCookieAgeAfterLoad();
                            setTimeout(function() {
                                updateMenuButtons();
                                validateToggleButtonState('enableCookieAge', true);
                            }, 50);
                            // Save settings (throttled)
                            requestModSave(false);
                            // Release lock after enabling
                            setTimeout(function() {
                                toggleLock = false;
                            }, 150);
                        })
                        .catch(function(error) {
                            // Script loading failed - revert toggle state
                            errorLog('Failed to load Cookie Age script:', error.message);
                            modSettings.enableCookieAge = false;
                            if (Game.JNE) {
                                Game.JNE.enableCookieAge = false;
                            }
                            // reflect disabled state in menu
                            setTimeout(function() {
                                updateMenuButtons();
                                validateToggleButtonState('enableCookieAge', false);
                            }, 50);
                            // Save settings (throttled) to persist reverted state
                            requestModSave(false);
                            // Show error to user
                            if (Game && Game.Prompt) {
                                Game.Prompt(
                                    '<h3>Failed to Load Cookie Age</h3>' +
                                    '<div class="block">Unable to load the Mysteries of the Cookie expansion from CDN.</div>' +
                                    '<div class="line"></div>' +
                                    '<div class="block">Please check your internet connection and try again.</div>' +
                                    '<div class="line"></div>' +
                                    '<div class="block">Error: ' + (error.message || 'Unknown error') + '</div>',
                                    [[loc('OK'), 0]]
                                );
                            }
                            // Release lock after error handling
                            setTimeout(function() {
                                toggleLock = false;
                            }, 150);
                        });
                    // Don't release lock here - wait for async operation to complete
                    asyncLockHandled = true;
                    return;
                } else {
                    // Script already loaded, enable immediately
                    enableCookieAgeAfterLoad();
                }
            } else {
                // preserve progress across toggles
                try {
                    if (window.CookieAge && window.CookieAge.getSaveData) {
                        if (!Game.JNE) Game.JNE = {};
                        Game.JNE.cookieAgeSavedData = window.CookieAge.getSaveData();
                    }
                } catch (e) {
                    errorLog('Failed to save Cookie Age data before disabling:', e);
                }

                // Disable Cookie Age mod functionality
                if (window.CookieAge && window.CookieAge.disable) {
                    window.CookieAge.disable();
                }

                // Force the vanilla game to recalculate AchievementsOwned
                if (Game.Achievements) {
                    var newAchievementsOwned = 0;
                    for (var achName in Game.Achievements) {
                        var ach = Game.Achievements[achName];
                        if (ach && ach.won && ach.pool !== 'shadow') {
                            newAchievementsOwned++;
                        }
                    }
                    Game.AchievementsOwned = newAchievementsOwned;
                }

                Game.CalculateGains();

            }

            setTimeout(() => {
                updateMenuButtons();
                validateToggleButtonState('enableCookieAge', enabled);
            }, 50);

            // Save settings (throttled)
            requestModSave(false);

        } catch (error) {
            console.error('[Toggle] Error in applyCookieAgeChange:', error);
        } finally {
            // Release lock after operation completes (only if not handled by async callback)
            if (!asyncLockHandled) {
                setTimeout(() => {
                    toggleLock = false;
                }, 150);
            }
        }
    }

    // apply Heavenly Upgrades changes
    window.applyHeavenlyUpgradesChange = function(enabled, isManualToggle) {
        var asyncLockHandled = false;

        try {
            modSettings.enableHeavenlyUpgrades = enabled;

            if (isManualToggle) {
                playToggleSound(enabled);
            }

            if (Game.JNE) {
                Game.JNE.enableHeavenlyUpgrades = enabled;
            }

            if (enabled) {
                var enableHeavenlyUpgradesAfterLoad = function() {
                    if (Game.JNE && Game.JNE.HeavenlyUpgrades && typeof Game.JNE.HeavenlyUpgrades.initialized === 'function' && Game.JNE.HeavenlyUpgrades.initialized()) {
                        if (Game.JNE.heavenlyUpgradesSavedData && Game.JNE.HeavenlyUpgrades.load) {
                            var huFileBlock = Game.JNE._huFileBlock;
                            Game.JNE.HeavenlyUpgrades.load(Game.JNE.heavenlyUpgradesSavedData);
                            recaptureHeavenlyForRun(huFileBlock);
                        }
                    }

                    if (Game.CalculateGains) {
                        Game.CalculateGains();
                    }
                    if (Game.recalculateGains) {
                        Game.recalculateGains = 1;
                    }

                    refreshStore();
                    refreshVanillaMenu();

                };

                if (!heavenlyUpgradesScriptLoaded) {
                    var scriptUrl = heavenlyUpgradesScriptUrl + '?v=' + Date.now();
                    var existingScript = document.querySelector('script[src*="heavenlyUpgrades.js"]');

                    if (!existingScript) {
                        var script = document.createElement('script');
                        script.src = scriptUrl;
                        script.async = true;

                        script.onload = function() {
                            heavenlyUpgradesScriptLoaded = true;
                            var checkInit = setInterval(function() {
                                if (Game.JNE && Game.JNE.HeavenlyUpgrades && typeof Game.JNE.HeavenlyUpgrades.initialized === 'function' && Game.JNE.HeavenlyUpgrades.initialized()) {
                                    clearInterval(checkInit);
                                    enableHeavenlyUpgradesAfterLoad();
                                    setTimeout(function() {
                                        updateMenuButtons();
                                        validateToggleButtonState('enableHeavenlyUpgrades', true);
                                    }, 50);
                                    requestModSave(false);
                                    setTimeout(function() {
                                        toggleLock = false;
                                    }, 150);
                                }
                            }, 100);

                            setTimeout(function() {
                                clearInterval(checkInit);
                                if (!toggleLock) return;
                                enableHeavenlyUpgradesAfterLoad();
                                setTimeout(function() {
                                    updateMenuButtons();
                                    validateToggleButtonState('enableHeavenlyUpgrades', true);
                                }, 50);
                                requestModSave(false);
                                setTimeout(function() {
                                    toggleLock = false;
                                }, 150);
                            }, 5000);
                        };

                        script.onerror = function() {
                            errorLog('Failed to load Heavenly Upgrades script');
                            modSettings.enableHeavenlyUpgrades = false;
                            if (Game.JNE) {
                                Game.JNE.enableHeavenlyUpgrades = false;
                            }
                            setTimeout(function() {
                                updateMenuButtons();
                                validateToggleButtonState('enableHeavenlyUpgrades', false);
                            }, 50);
                            requestModSave(false);
                            if (Game && Game.Prompt) {
                                Game.Prompt(
                                    '<h3>Failed to Load Heavenly Upgrades</h3>' +
                                    '<div class="block">Unable to load the Heavenly Upgrades expansion from CDN.</div>' +
                                    '<div class="line"></div>' +
                                    '<div class="block">Please check your internet connection and try again.</div>',
                                    [[loc('OK'), 0]]
                                );
                            }
                            setTimeout(function() {
                                toggleLock = false;
                            }, 150);
                        };

                        document.head.appendChild(script);
                        asyncLockHandled = true;
                        return;
                    } else {
                        heavenlyUpgradesScriptLoaded = true;
                        var checkInit = setInterval(function() {
                            if (Game.JNE && Game.JNE.HeavenlyUpgrades && typeof Game.JNE.HeavenlyUpgrades.initialized === 'function' && Game.JNE.HeavenlyUpgrades.initialized()) {
                                clearInterval(checkInit);
                                enableHeavenlyUpgradesAfterLoad();
                            }
                        }, 100);

                        setTimeout(function() {
                            clearInterval(checkInit);
                            enableHeavenlyUpgradesAfterLoad();
                        }, 2000);
                    }
                } else {
                    enableHeavenlyUpgradesAfterLoad();
                }
            } else {

                if (Game.CalculateGains) {
                    Game.CalculateGains();
                }
                if (Game.recalculateGains) {
                    Game.recalculateGains = 1;
                }

                refreshStore();
                refreshVanillaMenu();

                // Force immediate synchronous save before showing prompt
                requestModSave(true);

                // Show prompt immediately after save
                if (isManualToggle && Game.Prompt) {
                    Game.Prompt(
                        '<h3>Heavenly Upgrades Disabled</h3>' +
                        '<div class="block">Heavenly Upgrades have been disabled.</div>' +
                        '<div class="line"></div>' +
                        '<div class="block"><b>Please refresh the page</b> for the changes to take full effect.<br>Safely removing all the heavenly upgrades would be very complex and prone to failure, this is just the safe easy approach.</div>',
                        [
                            [loc('Refresh now'), 'location.reload();'],
                            [loc('Later'), 0]
                        ]
                    );
                }
            }

            setTimeout(function() {
                updateMenuButtons();
                validateToggleButtonState('enableHeavenlyUpgrades', enabled);
            }, 50);

            if (enabled) {
                requestModSave(false);
            }

        } catch (error) {
            console.error('[Toggle] Error in applyHeavenlyUpgradesChange:', error);
        } finally {
            if (!asyncLockHandled) {
                setTimeout(function() {
                    toggleLock = false;
                }, 150);
            }
        }
    }

    function validateToggleButtonState(settingName, expectedState) {
                try {
            var actualState = false;
            switch (settingName) {
                case 'enableCookieUpgrades':
                    actualState = !!modSettings.enableCookieUpgrades;
                    break;
                case 'enableBuildingUpgrades':
                    actualState = !!modSettings.enableBuildingUpgrades;
                    break;
                case 'enableKittenUpgrades':
                    actualState = !!modSettings.enableKittenUpgrades;
                    break;
                case 'enableHeavenlyUpgrades':
                    actualState = !!modSettings.enableHeavenlyUpgrades;
                    break;
                case 'enableMinigames':
                    actualState = !!modSettings.enableMinigames;
                    break;
                case 'enableCookieAge':
                    actualState = !!modSettings.enableCookieAge;
                    break;
                case 'enableExtraSeasons':
                    actualState = !!modSettings.enableExtraSeasons;
                    break;
                case 'shadowAchievements':
                    actualState = shadowAchievementMode;
                    break;
            }

            if (actualState !== expectedState) {
                // Force button update to reflect actual state
                updateMenuButtons();
            }
        } catch (error) {
            console.error('Toggle state validation error:', error);
        }
    }

    function applySettingChange(settingName, newState) {
        if (settingName === 'shadowAchievements') {
            shadowAchievementMode = newState;
        } else if (Object.prototype.hasOwnProperty.call(modSettings, settingName)) {
            modSettings[settingName] = newState;
        }
        // When enableMinigames is changed via this path (e.g. competition-mode prompt), also run enable/disable and sync
        if (settingName === 'enableMinigames') {
            if (!Game.JNE) Game.JNE = {};
            Game.JNE.enableMinigames = newState;
            Game.JNE.enableJSMiniGame = newState;
            Game.JNE.enableDownlineMinigame = newState;
            Game.JNE.enablePotionsMinigame = newState;
            minigameConfigs.forEach(function(cfg) {
                if (newState) { _enableMinigame(cfg); } else { _disableMinigame(cfg); }
                _syncMinigame(cfg);
            });
        }

        playToggleSound(newState);

        checkAndMarkBeyondTheLeaderboard();
        updateMenuButtons();
        requestModSave(false);
        toggleLock = false;
    }

    // enable/disable Lunar New Year season controls
    window.applyExtraSeasonsChange = function(enabled) {
        modSettings.enableExtraSeasons = enabled;
        if (!Game.JNE) Game.JNE = {};
        Game.JNE.enableExtraSeasons = enabled;

        if (enabled) {
            // Show Lunar biscuit if Season switcher is owned
            var mb = Game.Upgrades['Lunar biscuit'];
            if (mb && mb.pool === 'toggle' && Game.Has('Season switcher')) {
                Game.Unlock('Lunar biscuit');
            }
            createExtraSeasons();
            COUPONS.forEach(function(c) {
                var u = Game.Upgrades[c[0]], sv = modSaveData && modSaveData.upgrades && modSaveData.upgrades[c[0]];
                if (u && sv) { u.bought = sv.bought || 0; if (sv.unlocked || sv.bought) u.unlocked = 1; }
            });
            if (achievementsCreated) setExtraSeasonAchievements(true);
            // Recreate lantern shimmer type if it was deleted
            if (Game.shimmerTypes && !Game.shimmerTypes['lantern']) {
                createLanternShimmerType();
            }
            createTurkeyShimmerType();
            var cb = Game.Upgrades['Cornucopia biscuit'];
            if (cb && Game.Has('Season switcher')) Game.Unlock('Cornucopia biscuit');
        } else {
            setExtraSeasonAchievements(false);
            // Kill any active lanterns before deleting shimmer type
            if (Game.shimmers) {
                for (var i = Game.shimmers.length - 1; i >= 0; i--) {
                    if (Game.shimmers[i].type === 'lantern') {
                        Game.shimmers[i].die();
                    }
                }
            }
            COUPONS.forEach(function(c) { // keep purchases for when the seasons come back
                var u = Game.Upgrades[c[0]];
                if (u && modSaveData && modSaveData.upgrades) modSaveData.upgrades[c[0]] = { bought: u.bought || 0, unlocked: u.unlocked ? 1 : 0 };
            });
            // Delete the season definition, upgrade, and shimmer type
            delete Game.seasons['lunarnewyear'];
            if (Game.Upgrades['Lunar biscuit']) {
                delete Game.Upgrades['Lunar biscuit'];
            }
            if (Game.shimmerTypes && Game.shimmerTypes['lantern']) {
                delete Game.shimmerTypes['lantern'];
            }
            // Exit LNY if active
            if (Game.season === 'lunarnewyear') {
                Game.season = Game.baseSeason === 'lunarnewyear' ? '' : (Game.baseSeason || '');
                Game.seasonT = 0;
                Game.storeToRefresh = 1;
                Game.upgradesToRebuild = 1;
            }
            if (Game.baseSeason === 'lunarnewyear') {
                Game.baseSeason = '';
            }
            // Thanksgiving: kill turkeys, drop season, trigger and coupons
            for (var t = (Game.shimmers ? Game.shimmers.length : 0) - 1; t >= 0; t--) {
                if (Game.shimmers[t].type === 'turkey') Game.shimmers[t].die();
            }
            if (Game.shimmerTypes) delete Game.shimmerTypes['turkey'];
            delete Game.seasons['thanksgiving'];
            ['Cornucopia biscuit'].concat(COUPONS.map(function(c) { return c[0]; })).forEach(function(n) { delete Game.Upgrades[n]; });
            if (Game.baseSeason === 'thanksgiving') Game.baseSeason = '';
            if (Game.season === 'thanksgiving') {
                Game.season = Game.baseSeason;
                Game.seasonT = 0;
                Game.storeToRefresh = 1;
                Game.upgradesToRebuild = 1;
            }
        }

        playToggleSound(enabled);
        checkAndMarkBeyondTheLeaderboard();
        Game.storeToRefresh = 1;
        Game.upgradesToRebuild = 1;
        updateMenuButtons();
        requestModSave(false);
        toggleLock = false;
    };

    // Toggle CpS display unit function (cycles through seconds, minutes, hours, days)
    if (!window.JNE) window.JNE = {};
    window.JNE.openLink = function(url) {
        if (typeof App !== 'undefined' && App && App.openLink) { App.openLink(url); return false; }
        window.open(url, '_blank', 'noopener');
        return false;
    };
    window.JNE.toggleCpsDisplayUnit = function() {
        var units = ['seconds', 'minutes', 'hours', 'days'];
        var unitLabels = { 'seconds': 'Seconds', 'minutes': 'Minutes', 'hours': 'Hours', 'days': 'Days' };
        var currentIndex = units.indexOf(modSettings.cpsDisplayUnit || 'seconds');
        var nextIndex = (currentIndex + 1) % units.length;
        modSettings.cpsDisplayUnit = units[nextIndex];

        var cpsButton = document.getElementById('toggle-cps-display-unit');
        if (cpsButton) {
            var label = cpsButton.nextElementSibling;
            if (label && label.tagName === 'LABEL') {
                label.textContent = '(Toggles between seconds, minutes, and hours)';
            }
            cpsButton.innerHTML = 'CpS display: <b>' + unitLabels[modSettings.cpsDisplayUnit] + '</b>';
        }

        if (window.Game && Game.onMenu === 'stats' && typeof Game.UpdateMenu === 'function') {
            Game.UpdateMenu();
        }

        requestModSave(false);
    };

    window.JNE.toggleExtraStatItems = function() {
        modSettings.enableExtraStatItems = !modSettings.enableExtraStatItems;

        var statButton = document.getElementById('toggle-extra-stat-items');
        if (statButton) {
            var isOn = !!modSettings.enableExtraStatItems;
            statButton.innerHTML = 'Extra Stats: <b>' + (isOn ? 'ON' : 'OFF') + '</b>';
            statButton.className = 'smallFancyButton prefButton option' + (isOn ? '' : ' off');
        }

        if (window.Game && Game.onMenu === 'stats' && typeof Game.UpdateMenu === 'function') {
            Game.UpdateMenu();
        }
    };

    window.JNE.toggleMegaClickPopups = function() {
        modSettings.megaClickPopups = modSettings.megaClickPopups === false;

        var megaButton = document.getElementById('toggle-mega-click-popups');
        if (megaButton) {
            var isOn = modSettings.megaClickPopups !== false;
            megaButton.innerHTML = 'Mega Click popups: <b>' + (isOn ? 'ON' : 'OFF') + '</b>';
            megaButton.className = 'smallFancyButton prefButton option' + (isOn ? '' : ' off');
        }
    };

    window.applyClonesHighContrast = function() {
        var root = document.documentElement;
        if (root) root.classList.toggle('jne-clones-hc', !!modSettings.clonesHighContrast);
    };

    window.JNE.toggleClonesHighContrast = function() {
        modSettings.clonesHighContrast = !modSettings.clonesHighContrast;
        window.applyClonesHighContrast();

        var hcButton = document.getElementById('toggle-clones-high-contrast');
        if (hcButton) {
            var hcOn = !!modSettings.clonesHighContrast;
            hcButton.innerHTML = 'High contrast highlights: <b>' + (hcOn ? 'ON' : 'OFF') + '</b>';
            hcButton.className = 'smallFancyButton prefButton option' + (hcOn ? '' : ' off');
        }
    };

    // Combined menu injection function
    function injectMenus() {
        if (!Game._jneOriginalUpdateMenuJNE) Game._jneOriginalUpdateMenuJNE = Game.UpdateMenu;

        // patch vanilla writeIcon for null icons
        if (!Game._jneOriginalWriteIcon) {
            Game._jneOriginalWriteIcon = Game.writeIcon;
            Game.writeIcon = function(icon) {
                if (!icon || !Array.isArray(icon) || icon.length < 2) {
                    icon = [0, 0, (Game.resPath || 'https://orteil.dashnet.org/cookieclicker/') + 'img/icons.png'];
                }
                return Game._jneOriginalWriteIcon(icon);
            };
        }

        Game.UpdateMenu = function() {
            const result = Game._jneOriginalUpdateMenuJNE.call(this);

            // registered menu hooks from other modules
            if (Game.JNE && Game.JNE.menuHooks) {
                for (var i = 0; i < Game.JNE.menuHooks.length; i++) {
                    try {
                        Game.JNE.menuHooks[i]();
                    } catch (e) {
                        console.error('Menu hook error:', e);
                    }
                }
            }

            // Handle options menu injection
            if (Game.onMenu === 'prefs') {
                let menuContainer = document.getElementById('menu');
                // In Orteil wisdom gift buttons are hidden in every non normal gameplay mode so we shove this back in
                if (menuContainer && Game.ascensionMode != 0 && Game.Has('Wrapping paper') && !document.getElementById('giftStuff')) {
                    let title = menuContainer.querySelector('.title');
                    if (title) {
                        let can = Game.cookies >= 1000000000 && !Game.hasBuff('Gifted out');
                        let gift = document.createElement('div');
                        gift.id = 'giftStuff';
                        gift.className = 'optionBox';
                        gift.style.cssText = 'float:right;text-align:right;clear:both;overflow:hidden;margin-top:-32px;' + (can ? '' : 'opacity:0.5;');
                        gift.innerHTML = '<div class="icon" style="display:inline-block;float:right;margin:-4px;width:48px;height:48px;position:relative;background-position:' + (-34 * 48) + 'px ' + (-6 * 48) + 'px;"></div><br>' +
                            '<a class="option" ' + Game.clickStr + '="if (Game.cookies<1000000000 || Game.hasBuff(\'Gifted out\')){return false;}PlaySound(\'snd/tick.mp3\');Game.promptGiftSend();" style="position:relative;margin:0px;margin-bottom:2px;float:right;" ' + Game.getTooltip('<div style="min-width:200px;text-align:center;font-size:11px;" id="tooltipGiftRedeem"><b>' + loc("Send a gift") + '</b>' + (Game.hasBuff('Gifted out') ? '<br>' + loc("You've already sent or redeemed a gift recently.") : '') + (Game.cookies < 1000000000 ? '<br>' + loc("You need at least %1 cookies in bank to send and receive gifts.", loc("%1 cookie", LBeautify(1000000000))) : '') + '</div>', 'this') + '>' + loc("Send") + '</a><br>' +
                            '<a class="option" ' + Game.clickStr + '="if (Game.cookies<1000000000 || Game.hasBuff(\'Gifted out\')){return false;}PlaySound(\'snd/tick.mp3\');Game.promptGiftRedeem();" style="position:relative;margin:0px;float:right;" ' + Game.getTooltip('<div style="min-width:200px;text-align:center;font-size:11px;" id="tooltipGiftRedeem"><b>' + loc("Redeem a gift") + '</b>' + (Game.hasBuff('Gifted out') ? '<br>' + loc("You've already sent or redeemed a gift recently.") : '') + (Game.cookies < 1000000000 ? '<br>' + loc("You need at least %1 cookies in bank to send and receive gifts.", loc("%1 cookie", LBeautify(1000000000))) : '') + '</div>', 'this') + '>' + loc("Redeem") + '</a>';
                        title.appendChild(gift);
                    }
                }
                if (menuContainer && !document.getElementById('just-natural-expansion-settings')) {
                    let settingsDiv = document.createElement('div');
                    settingsDiv.id = 'just-natural-expansion-settings';
                    settingsDiv.className = 'block';
                    settingsDiv.style.cssText = 'padding:0px;margin:0px 4px;margin-top:20px;';
                    settingsDiv.innerHTML = `
                        <div class="subsection" style="padding:0px;">
                            <div class="title">${Game.JNE.modName} v${Game.JNE.modVersion}</div>
                              <div style="margin:10px 0px;color:#ccc;font-size:11px;line-height:1.3;">
							    <a href="https://discord.gg/vTyR5vWhQR" target="_blank" rel="noopener noreferrer" ${Game.clickStr}="return window.JNE.openLink(this.href);" style="color:#03adfc;font-weight:bold;">Join the Just Natural Expansion Discord</a> to connect with fellow players, swap strategies, get puzzle hints, catch sneak peeks of upcoming releases, and beta test new features before anyone else.<br>
							</div>
                            <div class="listing">
                                <a class="option" id="toggle-shadow-achievements" style="text-decoration:none;color:${modSettings.shadowAchievements ? 'lime' : 'red'};width:130px;display:inline-block;margin-left:-5px;text-align:right;font-size:12px;cursor:pointer;">
                                    Shadow Achievements<br><b style="font-size:12px;">${modSettings.shadowAchievements ? 'ON' : 'OFF'}</b>
                                </a>
                                <label>(Shadow achievements do not grant milk or affect gameplay, suitable for competition play.)</label>
                            </div>
                            <div class="listing">
                                <a class="option" id="toggle-cookie-upgrades" style="text-decoration:none;color:${modSettings.enableCookieUpgrades ? 'lime' : 'red'};width:130px;display:inline-block;margin-left:-5px;text-align:right;font-size:12px;cursor:pointer;">
                                    Cookie Upgrades<br><b style="font-size:12px;">${modSettings.enableCookieUpgrades ? 'ON' : 'OFF'}</b>
                                </a>
                                <label>(Cookie upgrades add cookies which increase CpS when purchased.)</label>
                            </div>
                            <div class="listing">
                                <a class="option" id="toggle-building-upgrades" style="text-decoration:none;color:${modSettings.enableBuildingUpgrades ? 'lime' : 'red'};width:130px;display:inline-block;margin-left:-5px;text-align:right;font-size:12px;cursor:pointer;">
                                    Building Upgrades<br><b style="font-size:12px;">${modSettings.enableBuildingUpgrades ? 'ON' : 'OFF'}</b>
                                </a>
                                <label>(Building upgrades add multipliers that affect specific buildings CpS.)</label>
                            </div>
                            <div class="listing">
                                <a class="option" id="toggle-kitten-upgrades" style="text-decoration:none;color:${modSettings.enableKittenUpgrades ? 'lime' : 'red'};width:130px;display:inline-block;margin-left:-5px;text-align:right;font-size:12px;cursor:pointer;">
                                    Kitten Upgrades<br><b style="font-size:12px;">${modSettings.enableKittenUpgrades ? 'ON' : 'OFF'}</b>
                                </a>
                                <label>(Kittens can be bought after earning enough milk, providing an overall boost to CpS.)</label>
                            </div>
                            <div class="listing">
                                <a class="option" id="toggle-heavenly-upgrades" style="text-decoration:none;color:${modSettings.enableHeavenlyUpgrades ? 'lime' : 'red'};width:130px;display:inline-block;margin-left:-5px;text-align:right;font-size:12px;cursor:pointer;">
                                    Heavenly Upgrades<br><b style="font-size:12px;">${modSettings.enableHeavenlyUpgrades ? 'ON' : 'OFF'}</b>
                                </a>
                                <label>${modSettings.enableHeavenlyUpgrades ? '(Purchasable during ascension, available after unlocking all Unshackled Upgrades.) <span style="color:#888;font-size:10px;">v' + (window.HeavenlyUpgrades ? window.HeavenlyUpgrades.VERSION : '?') + '</span>' : '(Purchasable during ascension, available after unlocking all Unshackled Upgrades.)'}</label>
                            </div>
                            <div class="listing">
                                <a class="option" id="toggle-minigames" style="text-decoration:none;color:${modSettings.enableMinigames ? 'lime' : 'red'};width:130px;display:inline-block;margin-left:-5px;text-align:right;font-size:12px;cursor:pointer;">
                                    Minigames<br><b style="font-size:12px;">${modSettings.enableMinigames ? 'ON' : 'OFF'}</b>
                                </a>
                                <label>${modSettings.enableMinigames ? '(Enables minigames for JS Consoles (v' + (window.TerminalMinigame ? window.TerminalMinigame.VERSION : '?') + '), Fractal Engines (v' + (window.DownlineMinigame ? window.DownlineMinigame.VERSION : '?') + '), Alchemy Labs (v' + (window.PotionsMinigame ? window.PotionsMinigame.VERSION : '?') + '), and Yous (v' + (window.ClonesMinigame ? window.ClonesMinigame.VERSION : '?') + ').)' : '(Enables minigames for JS Consoles, Fractal Engines, Alchemy Labs, and Yous.)'}</label>
                            </div>
                            <div class="listing">
                                <a class="option" id="toggle-extra-seasons" style="text-decoration:none;color:${modSettings.enableExtraSeasons ? 'lime' : 'red'};width:130px;display:inline-block;margin-left:-5px;text-align:right;font-size:12px;cursor:pointer;">
                                    Extra Seasons<br><b style="font-size:12px;">${modSettings.enableExtraSeasons ? 'ON' : 'OFF'}</b>
                                </a>
                                <label>(Adds new seasons for Lunar New Year and Thanksgiving.)</label>
                            </div>
                            <div class="listing">
                                <a class="option" id="toggle-cookie-age" style="text-decoration:none;color:${modSettings.enableCookieAge ? 'lime' : 'red'};width:130px;display:inline-block;margin-left:-5px;text-align:right;font-size:12px;cursor:pointer;">
                                    Mysteries of the Cookie<br><b style="font-size:12px;">${modSettings.enableCookieAge ? 'ON' : 'OFF'}</b>
                                </a>
                                <label>${modSettings.enableCookieAge ? 'An occult mystery adventure packed with riddles, puzzles, ciphers, and hidden clues. Unravel the secrets of the ancient Order of the Cookie. Only the sharpest players will succeed. <span style="color:#888;font-size:10px;">v' + (window.CookieAge ? window.CookieAge.VERSION : '?') + '</span>' : 'An occult mystery adventure packed with riddles, puzzles, ciphers, and hidden clues. Unravel the secrets of the ancient Order of the Cookie. Only the sharpest players will succeed.'}</label>
                            </div>
                        </div>
                    `;

                    // Insert JNE settings section at the end of the Settings subsection
                    let screenReaderButton = menuContainer.querySelector('#screenreaderButton');
                    let settingsSubsection = screenReaderButton ? screenReaderButton.closest('.subsection') : null;
                    if (!settingsSubsection) {
                        let subsections = menuContainer.querySelectorAll('.subsection');
                        settingsSubsection = subsections.length > 0 ? subsections[subsections.length - 1] : null;
                    }
                    if (settingsSubsection) {
                        let listings = settingsSubsection.querySelectorAll('.listing');
                        let targetListing = listings.length > 0 ? listings[listings.length - 1] : null;
                        if (targetListing) {
                            settingsSubsection.insertBefore(settingsDiv, targetListing.nextSibling);
                        } else {
                            settingsSubsection.appendChild(settingsDiv);
                        }
                    } else {
                        menuContainer.appendChild(settingsDiv);
                    }

                    // Add event listeners to the toggle buttons
                    setTimeout(() => {
                        // Shadow achievements toggle
                        let shadowToggle = settingsDiv.querySelector('#toggle-shadow-achievements');
                        if (shadowToggle) {
                            shadowToggle.addEventListener('click', function() {
                                toggleSetting('shadowAchievements');
                            });
                        }

                        // Cookie upgrades toggle
                        let cookieToggle = settingsDiv.querySelector('#toggle-cookie-upgrades');
                        if (cookieToggle) {
                            cookieToggle.addEventListener('click', function() {
                                toggleSetting('enableCookieUpgrades');
                            });
                        }

                        // Building upgrades toggle
                        let buildingToggle = settingsDiv.querySelector('#toggle-building-upgrades');
                        if (buildingToggle) {
                            buildingToggle.addEventListener('click', function() {
                                toggleSetting('enableBuildingUpgrades');
                            });
                        }

                        // Kitten upgrades toggle
                        let kittenToggle = settingsDiv.querySelector('#toggle-kitten-upgrades');
                        if (kittenToggle) {
                            kittenToggle.addEventListener('click', function() {
                                toggleSetting('enableKittenUpgrades');
                            });
                        }

                        // Heavenly upgrades toggle
                        let heavenlyToggle = settingsDiv.querySelector('#toggle-heavenly-upgrades');
                        if (heavenlyToggle) {
                            heavenlyToggle.addEventListener('click', function() {
                                toggleSetting('enableHeavenlyUpgrades');
                            });
                        }

                        // Minigames toggle
                        let minigamesToggle = settingsDiv.querySelector('#toggle-minigames');
                        if (minigamesToggle) {
                            minigamesToggle.addEventListener('click', function() {
                                toggleSetting('enableMinigames');
                            });
                        }

                        // Cookie Age toggle
                        let cookieAgeToggle = settingsDiv.querySelector('#toggle-cookie-age');
                        if (cookieAgeToggle) {
                            cookieAgeToggle.addEventListener('click', function() {
                                toggleSetting('enableCookieAge');
                            });
                        }

                        let extraSeasonsToggle = settingsDiv.querySelector('#toggle-extra-seasons');
                        if (extraSeasonsToggle) {
                            extraSeasonsToggle.addEventListener('click', function() {
                                toggleSetting('enableExtraSeasons');
                            });
                        }

                        updateMenuButtons();
                    }, 10);

                    // Add Extra Stat Items and CpS display toggle buttons after Screen reader mode button
                    {
                        let screenReaderButton = menuContainer.querySelector('#screenreaderButton');
                        let targetListing = screenReaderButton ? screenReaderButton.closest('.listing') : null;
                        if (!targetListing) {
                            let listings = menuContainer.querySelectorAll('.listing');
                            targetListing = listings.length > 0 ? listings[listings.length - 1] : null;
                        }
                        if (targetListing) {
                            let insertAfter = targetListing;

                            if (!menuContainer.querySelector('#toggle-extra-stat-items')) {
                                let extraStatItemsListing = document.createElement('div');
                                extraStatItemsListing.className = 'listing';
                                var extraStatItemsOn = !!modSettings.enableExtraStatItems;
                                extraStatItemsListing.innerHTML = '<a class="smallFancyButton prefButton option' + (extraStatItemsOn ? '' : ' off') + '" id="toggle-extra-stat-items" ' + Game.clickStr + '="window.JNE.toggleExtraStatItems(); PlaySound(\'snd/tick.mp3\');">Extra Stats: <b>' + (extraStatItemsOn ? 'ON' : 'OFF') + '</b></a><label>(Adds extra info to the stats section)</label>';
                                targetListing.parentNode.insertBefore(extraStatItemsListing, insertAfter.nextSibling);
                                insertAfter = extraStatItemsListing;
                            }

                            if (Game.Has('Cookie calculations') && !menuContainer.querySelector('#toggle-cps-display-unit')) {
                                let cpsDisplayListing = document.createElement('div');
                                cpsDisplayListing.className = 'listing';
                                var unitLabels = { 'seconds': 'Seconds', 'minutes': 'Minutes', 'hours': 'Hours', 'days': 'Days' };
                                var currentUnit = modSettings.cpsDisplayUnit || 'seconds';
                                cpsDisplayListing.innerHTML = '<a class="option smallFancyButton" id="toggle-cps-display-unit" ' + Game.clickStr + '="window.JNE.toggleCpsDisplayUnit(); PlaySound(\'snd/tick.mp3\');">CpS display: <b>' + unitLabels[currentUnit] + '</b></a><label>(Toggles between seconds, minutes, and hours)</label>';
                                targetListing.parentNode.insertBefore(cpsDisplayListing, insertAfter.nextSibling);
                            }

                            if (!menuContainer.querySelector('#toggle-mega-click-popups')) {
                                let megaPopupListing = document.createElement('div');
                                megaPopupListing.className = 'listing';
                                var megaPopupsOn = modSettings.megaClickPopups !== false;
                                megaPopupListing.innerHTML = '<a class="smallFancyButton prefButton option' + (megaPopupsOn ? '' : ' off') + '" id="toggle-mega-click-popups" ' + Game.clickStr + '="window.JNE.toggleMegaClickPopups(); PlaySound(\'snd/tick.mp3\');">Mega Click popups: <b>' + (megaPopupsOn ? 'ON' : 'OFF') + '</b></a><label>(Shows a popup when a mega click lands)</label>';
                                let megaAnchor = menuContainer.querySelector('#toggle-cps-display-unit');
                                megaAnchor = megaAnchor ? megaAnchor.closest('.listing') : insertAfter;
                                megaAnchor.parentNode.insertBefore(megaPopupListing, megaAnchor.nextSibling);
                            }

                            // only once Clone Escape's building is owned
                            let megaRow = menuContainer.querySelector('#toggle-mega-click-popups');
                            let cloneYou = Game.Objects && Game.Objects['You'];
                            if (megaRow && cloneYou && cloneYou.level > 0 && !menuContainer.querySelector('#toggle-clones-high-contrast')) {
                                let hcListing = document.createElement('div');
                                hcListing.className = 'listing';
                                let hcOn = !!modSettings.clonesHighContrast;
                                hcListing.innerHTML = '<a class="smallFancyButton prefButton option' + (hcOn ? '' : ' off') + '" id="toggle-clones-high-contrast" ' + Game.clickStr + '="window.JNE.toggleClonesHighContrast(); PlaySound(\'snd/tick.mp3\');">High contrast highlights: <b>' + (hcOn ? 'ON' : 'OFF') + '</b></a><label>(Clone Escape hover highlights use a color-blind friendly orange)</label>';
                                let megaRowListing = megaRow.closest('.listing');
                                megaRowListing.parentNode.insertBefore(hcListing, megaRowListing.nextSibling);
                            }
                        }
                    }
                }
            }

            function generatePuzzleCompletionStats() {
                if (!Game.JNE || !Game.JNE.enableCookieAge || !window.CookieAge) {
                    return '';
                }

                try {
                    if (!window.CookieAge.getPuzzleRegistry || !window.CookieAge.getTrackStatus) {
                        return '';
                    }

                    var puzzleRegistry = CookieAge.getPuzzleRegistry();
                    if (!puzzleRegistry) {
                        return '';
                    }

                    var trackStatus = CookieAge.getTrackStatus();
                    if (!trackStatus) {
                        return '';
                    }

                    var html = '';

                    function countUnlockedPuzzles(trackType, puzzleRegistry) {
                        var trackPuzzles = getPuzzlesByType(trackType, puzzleRegistry);
                        var unlockedCount = 0;
                        for (var i = 0; i < trackPuzzles.length; i++) {
                            var puzzleId = trackPuzzles[i];
                            if (window.CookieAge && window.CookieAge.isPuzzleUnlocked &&
                                window.CookieAge.isPuzzleUnlocked(puzzleId)) {
                                unlockedCount++;
                            }
                        }
                        return unlockedCount;
                    }

                    var investigateUnlockedCount = countUnlockedPuzzles('investigate', puzzleRegistry);
                    var infiltrateUnlockedCount = countUnlockedPuzzles('infiltrate', puzzleRegistry);
                    var chooseUnlockedCount = countUnlockedPuzzles('choose', puzzleRegistry);
                    var hasInvestigateContent = investigateUnlockedCount > 0;
                    var hasInfiltrateContent = infiltrateUnlockedCount > 0;
                    var hasChooseContent = chooseUnlockedCount > 0;

                    // Generate stats for each track
                    ['investigate', 'infiltrate', 'choose'].forEach(function(trackType) {
                        // Skip tracks that have no unlocked content
                        var hasContent = (trackType === 'investigate' && hasInvestigateContent) ||
                                        (trackType === 'infiltrate' && hasInfiltrateContent) ||
                                        (trackType === 'choose' && hasChooseContent);

                        if (!hasContent) {
                            return; // Skip this track entirely
                        }

                        var track = trackStatus[trackType];
                        var trackPuzzles = getPuzzlesByType(trackType, puzzleRegistry);
                        var completedCount = track.progress || 0;
                        var totalCount = trackPuzzles.length;

                        // Only show track title if multiple tracks have unlocked content
                        var hasMultipleTracks = (hasInvestigateContent ? 1 : 0) + (hasInfiltrateContent ? 1 : 0) + (hasChooseContent ? 1 : 0) > 1;
                        if (hasMultipleTracks) {
                            // Static track titles
                            var trackTitle = trackType === 'investigate' ? 'Investigate the Order of the Cookie' :
                                           trackType === 'infiltrate' ? '<br>Infiltrate the Brotherhood' :
                                           '<br>Choose Your Allegiance';
                            html += `<div class="listing"><b>${trackTitle}</b></div>`;
                        }

                        // Always generate icons for unlocked puzzles/clues in this track
                        var trackIconsHTML = '';

                        // Add completed puzzles for this track
                        for (var i = 0; i < completedCount; i++) {
                            var puzzleId = trackPuzzles[i];
                            var puzzle = puzzleRegistry[puzzleId];
                            if (puzzle && puzzle.mainIcon && puzzle.description) {
                                var icon = puzzle.mainIcon;
                                var iconId = 'puzzle-icon-' + trackType + '-' + puzzleId;
                                var crateClass = 'crate upgrade enabled';
                                if (!Game.prefs.crates) crateClass += ' noFrame';

                                var iconUrl = resolveSheet(icon[2]);

                                var description = puzzle.description.replace(/\\n/g, '<br>');
                                var clue = (puzzle.clue || puzzle.description).replace(/\\n/g, '<br>');

                                // Process conditional text if Cookie Age is available
                                if (window.CookieAge && window.CookieAge.processConditionalText) {
                                    description = window.CookieAge.processConditionalText(description);
                                    clue = window.CookieAge.processConditionalText(clue);
                                }

                                var tooltipFunction = function(puzzleIcon, puzzleName, puzzleDescription, puzzleClue) {
                                    return function() {
                                        var showClue = Game.keys && (Game.keys[16] || Game.keys.shiftKey);
                                        var displayText = showClue ? puzzleClue : puzzleDescription;
                                        var hintText = showClue ? '' : '<div style="font-size:60%;color:rgba(255,255,255,0.4);margin-top:4px;text-align:center;font-weight:bold;"><br>(Hold Shift to view original clue)</div>';

                                        return `<div style="position:absolute;left:1px;top:1px;right:1px;bottom:1px;background:linear-gradient(125deg,rgba(50,40,40,1) 0%,rgba(50,40,40,0) 20%);mix-blend-mode:screen;z-index:1;"></div><div style="z-index:10;padding:8px 4px;min-width:350px;position:relative;" id="tooltipCrate"><div class="icon" style="float:left;margin-left:-8px;margin-top:-8px;background-position: -${puzzleIcon[0] * 48}px -${puzzleIcon[1] * 48}px; background-image: url('${puzzleIcon[2]}');"></div><div class="name">${puzzleName}</div><div class="tag" style="background-color:#ff6b6b;">Puzzle</div><div class="tag" style="background-color:#fff;">Solved</div><div class="line"></div><div class="description">${displayText}</div>${hintText}</div>`;
                                    };
                                }(icon, puzzle.name, description, clue);

                                trackIconsHTML += `<div class="${crateClass}" style="background-position: -${icon[0] * 48}px -${icon[1] * 48}px; background-image: url('${iconUrl}');" id="${iconId}"></div>`;

                                // Store tooltip function for later attachment
                                if (!window.CookieAge) window.CookieAge = {};
                                if (!window.CookieAge.puzzleTooltips) window.CookieAge.puzzleTooltips = {};
                                window.CookieAge.puzzleTooltips[iconId] = tooltipFunction;
                            }
                        }

                        // Add next puzzle in locked state (only if dependencies are met)
                        if (completedCount < totalCount) {
                            var nextPuzzleId = trackPuzzles[completedCount];
                            var nextPuzzle = puzzleRegistry[nextPuzzleId];
                            var isUnlocked = window.CookieAge && window.CookieAge.isPuzzleUnlocked ?
                                           window.CookieAge.isPuzzleUnlocked(nextPuzzleId) : false;
                            if (nextPuzzle && isUnlocked) {
                                var iconId = 'puzzle-icon-next-' + trackType + '-' + nextPuzzleId;
                                var crateClass = 'crate upgrade';
                                if (!Game.prefs.crates) crateClass += ' noFrame';

                                var clue = nextPuzzle.clue || nextPuzzle.description;

                                // Process conditional text if Cookie Age is available
                                if (window.CookieAge && window.CookieAge.processConditionalText) {
                                    clue = window.CookieAge.processConditionalText(clue);
                                }
                                var tooltipHTML = `<div style="position:absolute;left:1px;top:1px;right:1px;bottom:1px;background:linear-gradient(125deg,rgba(50,40,40,1) 0%,rgba(50,40,40,0) 20%);mix-blend-mode:screen;z-index:1;"></div><div style="z-index:10;padding:8px 4px;min-width:350px;position:relative;" id="tooltipCrate"><div class="icon" style="float:left;margin-left:-8px;margin-top:-8px;background-position: -${7 * 48}px -${17 * 48}px; background-image: url('${getSpriteSheet('custom')}');"></div><div class="name">Next Puzzle</div><div class="tag" style="background-color:#ff6b6b;">Puzzle</div><div class="tag" style="background-color:#fff;">Unsolved</div><div class="line"></div><div class="description">${clue}</div></div>`;

                                trackIconsHTML += `<div class="${crateClass}" style="background-position: -${7 * 48}px -${17 * 48}px; background-image: url('${getSpriteSheet('custom')}');" id="${iconId}" ${Game.getTooltip(tooltipHTML, 'middle', true)}></div>`;
                            }
                        }

                        // Add track icons if any exist
                        if (trackIconsHTML) {
                            html += `<div class="listing crateBox">${trackIconsHTML}</div>`;
                        }
                    });

                    return html;
                } catch (error) {
                    console.error('[Just Natural Expansion] Error generating puzzle completion stats:', error);
                    return '';
                }
            }

            function getPuzzlesByType(type, registry) {
                var puzzles = [];
                for (var id in registry) {
                    if (registry[id].type === type) {
                        puzzles.push(id);
                    }
                }
                // Sort by trackOrder to maintain proper puzzle sequence
                return puzzles.sort(function(a, b) {
                    var orderA = registry[a].trackOrder || 0;
                    var orderB = registry[b].trackOrder || 0;
                    return orderA - orderB;
                });
            }

            // Handle stats menu injection
            if (Game.onMenu === 'stats') {
                let menuContainer = document.getElementById('menu');

                function formatCpsTime(value) {
                    if (!Game.cookiesPs || Game.cookiesPs <= 0) return '';
                    var secondsOfProduction = value / Game.cookiesPs;
                    var yearsOfProduction = secondsOfProduction / (365.25 * 24 * 60 * 60);
                    if (yearsOfProduction >= 1) return `${Beautify(yearsOfProduction, 2)} years of CpS`;
                    if (yearsOfProduction >= 0.01) return `${Beautify(yearsOfProduction, 4)} years of CpS`;
                    var daysOfProduction = secondsOfProduction / (24 * 60 * 60);
                    if (daysOfProduction >= 1) return `${Beautify(daysOfProduction, 2)} days of CpS`;
                    var hoursOfProduction = secondsOfProduction / (60 * 60);
                    if (hoursOfProduction >= 1) return `${Beautify(hoursOfProduction, 2)} hours of CpS`;
                    var minutesOfProduction = secondsOfProduction / 60;
                    if (minutesOfProduction >= 1) return `${Beautify(minutesOfProduction, 2)} minutes of CpS`;
                    return `${Beautify(secondsOfProduction, 2)} seconds of CpS`;
                }

                function getAnnualizedReturnsText() {
                    if (!Game.Has('Annualized returns')) return '';
                    var t = formatCpsTime(Game.cookies);
                    return t ? `<b>Cookie Bank:</b> ${t}` : '';
                }

                function getCookiesPerClickText() {
                    if (!Game.Has('Annualized returns')) return '';
                    return `<b>Cookies per click:</b> ${Beautify(Game.computedMouseCps || 0)}`;
                }

                if (menuContainer && !document.getElementById('mod-stats-section')) {

                    function getCurrentRunningTotal(savedLifetime, currentGameValue) {
                        return (savedLifetime || 0) + (currentGameValue || 0);
                    }

                    function formatLifetimeStat(value, label, showZero = false) {
                        if (value > 0 || (showZero && value >= 0)) {
                            // Special formatting for stock market profit
                            if (label.includes('stock market profit')) {
                                return `<div class="listing"><b>${label}:</b> $${value.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>`;
                            }
                            return `<div class="listing"><b>${label}:</b> ${value.toLocaleString()}</div>`;
                        }
                        return '';
                    }

                    // Create our mod stats section
                    let modStatsDiv = document.createElement('div');
                    modStatsDiv.id = 'mod-stats-section';
                    modStatsDiv.className = 'subsection';

                    let lifetimeStatsHTML = '';
                    lifetimeStatsHTML += formatLifetimeStat(
                        Game.JNE.getLifetimeReindeer(),
                        'Reindeer clicked'
                    );
                    if (modSettings.enableExtraSeasons) {
                        var currentSessionLanterns = modTracking.lanternsClicked || 0;
                        var lifetimeLanterns = lifetimeData.lanternsClicked || 0;
                        var totalLanterns = currentSessionLanterns + lifetimeLanterns;
                        var currentSessionTurkeys = modTracking.turkeysCaught || 0;
                        var totalTurkeys = currentSessionTurkeys + (lifetimeData.turkeysCaught || 0);
                        if (totalTurkeys > 0) {
                            var turkeyDisplayValue = lifetimeData.turkeysCaught > 0
                                ? `${currentSessionTurkeys} (all time: ${totalTurkeys})`
                                : currentSessionTurkeys.toString();
                            lifetimeStatsHTML += `<div class="listing"><b>Turkeys collected:</b> ${turkeyDisplayValue}</div>`;
                        }
                        if (totalLanterns > 0) {
                            var zodiacCount = Game.JNE.getZodiacVisitCount();
                            var lanternDisplayValue = lifetimeLanterns > 0
                                ? `${currentSessionLanterns} (all time: ${totalLanterns})`
                                : currentSessionLanterns.toString();
                            lifetimeStatsHTML += `<div class="listing"><b>Lanterns collected:</b> ${lanternDisplayValue}</div>`;
                            if (zodiacCount > 0 && (modSettings.enableExtraStatItems || !(Game.Achievements['Everything Everywhere All at Once'] && Game.Achievements['Everything Everywhere All at Once'].won))) {
                                lifetimeStatsHTML += `<div class="listing"><b>Zodiac signs experienced:</b> ${zodiacCount}/12</div>`;
                            }
                        }
                    }
                    lifetimeStatsHTML += formatLifetimeStat(
                        Game.JNE.getLifetimeStockMarketAssets(),
                        'Lifetime stock market profit'
                    );
                    lifetimeStatsHTML += formatLifetimeStat(
                        Game.JNE.getLifetimeShinyWrinklers(),
                        'Shiny wrinklers burst'
                    );
                    lifetimeStatsHTML += formatLifetimeStat(
                        Game.JNE.getLifetimeClicklers(),
                        'Clicklers burst'
                    );
                    lifetimeStatsHTML += formatLifetimeStat(
                        Game.JNE.getLifetimeWrinklers(),
                        'Wrinklers burst',
                        true
                    );
                    lifetimeStatsHTML += formatLifetimeStat(
                        Game.JNE.getLifetimeWrathCookies(),
                        'Wrath cookies clicked'
                    );

                    lifetimeStatsHTML += formatLifetimeStat(
                        Game.JNE.getLifetimeCookieClicks(),
                        'Cookie clicks'
                    );
                    var currentSessionFish = (Game.JNE && Game.JNE.cookieFishCaught) ? Game.JNE.cookieFishCaught : 0;
                    var lifetimeFish = lifetimeData.cookieFishCaught || 0;
                    var totalFish = currentSessionFish + lifetimeFish;
                    if (totalFish > 0) {
                        var fishDisplayValue = lifetimeFish > 0
                            ? `${currentSessionFish} (all time: ${totalFish})`
                            : currentSessionFish.toString();
                        lifetimeStatsHTML += `<div class="listing"><b>Cookie fish caught:</b> ${fishDisplayValue}</div>`;
                    }
                    var currentSessionJackpots = (Game.JNE && Game.JNE.bingoJackpotWins) ? Game.JNE.bingoJackpotWins : 0;
                    var lifetimeJackpots = lifetimeData.bingoJackpotWins || 0;
                    var totalJackpots = currentSessionJackpots + lifetimeJackpots;
                    if (totalJackpots > 0) {
                        var jackpotDisplayValue = lifetimeJackpots > 0
                            ? `${currentSessionJackpots} (all time: ${totalJackpots})`
                            : currentSessionJackpots.toString();
                        lifetimeStatsHTML += `<div class="listing"><b>Bingo center slot jackpots:</b> ${jackpotDisplayValue}</div>`;
                    }
                    if (modSettings.enableExtraStatItems || !(Game.Achievements['Faithless Loyalty'] && Game.Achievements['Faithless Loyalty'].won)) {
                        lifetimeStatsHTML += formatLifetimeStat(
                            modTracking.templeSwapsTotal || 0,
                            'Gods swapped (this ascension)',
                            true
                        );
                    }
                    if (modSettings.enableExtraStatItems || !(Game.Achievements['Fifty Shades of Clay'] && Game.Achievements['Fifty Shades of Clay'].won)) {
                        lifetimeStatsHTML += formatLifetimeStat(
                            modTracking.soilChangesTotal || 0,
                            'Soil changes (this ascension)',
                            true
                        );
                    }
                    lifetimeStatsHTML += formatLifetimeStat(
                        getCurrentRunningTotal(lifetimeData.pledges, Game.pledges) + getCurrentRunningTotal(lifetimeData.elderCovenantToggles, 0),
                        'Grandmatriarchies quashed'
                    );

                    if (lifetimeData.lastGardenSacrificeTime && (modSettings.enableExtraStatItems || !(Game.Achievements['I feel the need for seed'] && Game.Achievements['I feel the need for seed'].won))) {
                        var timeElapsed = Date.now() - lifetimeData.lastGardenSacrificeTime;
                        var timeLimit = 5 * 24 * 60 * 60 * 1000; // 5 days in milliseconds
                        var timeRemaining = timeLimit - timeElapsed;
                        var dhm = Math.floor(Math.abs(timeRemaining) / (24 * 60 * 60 * 1000)) + 'd ' +
                                  Math.floor((Math.abs(timeRemaining) % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000)) + 'h ' +
                                  Math.floor((Math.abs(timeRemaining) % (60 * 60 * 1000)) / (60 * 1000)) + 'm';

                        if (timeRemaining > 0) {
                            lifetimeStatsHTML += `<div class="listing"><b>Garden sacrifice timer:</b> ${dhm} remaining</div>`;
                        } else if (modSettings.enableExtraStatItems) {
                            lifetimeStatsHTML += `<div class="listing"><b>Time since last garden sacrifice:</b> ${dhm} ago</div>`;
                        }
                    }

                    if (modSettings.enableExtraStatItems) {
                        var gardenSacrificeCount = (Game.Objects['Farm'] && Game.Objects['Farm'].minigame && Game.Objects['Farm'].minigame.convertTimes) || 0;
                        if (gardenSacrificeCount > 0) {
                            lifetimeStatsHTML += `<div class="listing"><b>Garden sacrifices:</b> ${gardenSacrificeCount.toLocaleString()}</div>`;
                        }
                    }

                    var annualizedReturnsText = getAnnualizedReturnsText();
                    if (annualizedReturnsText) {
                        lifetimeStatsHTML += `<div class="listing" id="annualized-returns-stat">${annualizedReturnsText}</div>`;
                    }
                    var cookiesPerClickText = getCookiesPerClickText();
                    if (cookiesPerClickText) {
                        lifetimeStatsHTML += `<div class="listing" id="cookies-per-click-stat">${cookiesPerClickText}</div>`;
                    }

                    var modAchievementsUnlocked = 0;
                    var totalModAchievements = 0;
                    var modUpgradesPurchased = 0;
                    var totalModUpgrades = 0;

                    if (modAchievementNames) {
                        modAchievementNames.forEach(name => {
                            if (Game.Achievements[name]) {
                                // "Beyond the Leaderboard" is always a shadow achievement, even outside shadow mode
                                if (name !== 'Beyond the Leaderboard') {
                                    totalModAchievements++;
                                    if (Game.Achievements[name].won) {
                                        modAchievementsUnlocked++;
                                    }
                                }
                            }
                        });
                    }

                    var modUpgradeNamesList = getModUpgradeNames() || [];
                    totalModUpgrades = modUpgradeNamesList.length;

                    modUpgradeNamesList.forEach(function(upgradeName) {
                        var upgrade = Game.Upgrades && Game.Upgrades[upgradeName];
                        if (upgrade && upgrade.bought) {
                            modUpgradesPurchased++;
                        }
                    });

                    // Calculate percentages
                    var achievementPercentage = totalModAchievements > 0 ? Math.round((modAchievementsUnlocked / totalModAchievements) * 100) : 0;
                    var upgradePercentage = totalModUpgrades > 0 ? Math.round((modUpgradesPurchased / totalModUpgrades) * 100) : 0;

                    modStatsDiv.innerHTML = `
                        <div class="title">${Game.JNE.modName} v${Game.JNE.modVersion}</div>
                        <div id="statsMod">
                            <div class="listing"><b>Mod achievements unlocked:</b> ${modAchievementsUnlocked} / ${totalModAchievements} (${achievementPercentage}%)</div>
                            <div class="listing"><b>Mod upgrades purchased:</b> ${modUpgradesPurchased} / ${totalModUpgrades} (${upgradePercentage}%)</div>
                            ${lifetimeStatsHTML}
                        </div>
                    `;

                    // Find the Special section and insert our section after it
                    let specialSection = null;
                    let generalSection = null;
                    let subsections = menuContainer.querySelectorAll('.subsection');

                    for (let i = 0; i < subsections.length; i++) {
                        let subsection = subsections[i];
                        let title = subsection.querySelector('.title');
                        if (title) {
                            if (title.textContent.includes('Special')) {
                                specialSection = subsection;
                            } else if (title.textContent.includes('General')) {
                                generalSection = subsection;
                            }
                        }
                    }

                    if (specialSection) {

                        specialSection.parentNode.insertBefore(modStatsDiv, specialSection.nextSibling);
                    } else if (generalSection) {

                        generalSection.parentNode.insertBefore(modStatsDiv, generalSection.nextSibling);
                    } else {

                        menuContainer.appendChild(modStatsDiv);
                    }

                    // Add puzzle completion stats section if Cookie Age mystery minigame is enabled
                    if (Game.JNE && Game.JNE.enableCookieAge) {
                        var puzzleStatsHTML = generatePuzzleCompletionStats();
                        // Always show the puzzle section if Cookie Age is enabled, even if no puzzles completed yet
                        if (puzzleStatsHTML || (window.CookieAge && window.CookieAge.getPuzzleRegistry && window.CookieAge.getPuzzleStatus)) {
                            // Create separate puzzle section
                            let puzzleStatsDiv = document.createElement('div');
                            puzzleStatsDiv.id = 'mod-puzzle-stats-section';
                            puzzleStatsDiv.className = 'subsection';

                            puzzleStatsDiv.innerHTML = `
                                <div class="title">Mysteries of the Cookie Age</div>
                                <div id="statsPuzzles">
                                    ${puzzleStatsHTML}
                                </div>
                            `;

                            // Insert after our main mod stats section
                            modStatsDiv.parentNode.insertBefore(puzzleStatsDiv, modStatsDiv.nextSibling);

                            // Create hint purchase controller
                            var hintIconX = 29;
                            var hintIconY = 14;
                            var hintIconId = 'hintPurchaseController';

                            // Create tooltip function - getHintTooltipContent now returns fully wrapped HTML with icon
                            if (!window.CookieAge) window.CookieAge = {};
                            window.CookieAge.hintRefillTooltip = function() {
                                try {
                                    if (window.CookieAge && typeof window.CookieAge.getHintTooltipContent === 'function') {
                                        return window.CookieAge.getHintTooltipContent();
                                    } else {
                                        return '<div style="padding:8px 4px;min-width:350px;position:relative;" id="tooltipCrate"><div class="name">Puzzle Hints</div><div class="description">System not initialized</div></div>';
                                    }
                                } catch (e) {
                                    console.error('Error in hint tooltip:', e);
                                    return '<div style="padding:8px 4px;min-width:350px;position:relative;" id="tooltipCrate"><div class="name">Puzzle Hints</div><div class="description">Error: ' + (e.message || 'Unknown error') + '</div></div>';
                                }
                            };

                            // Build hint controller div
                            var statsPuzzlesDiv = puzzleStatsDiv.querySelector('#statsPuzzles');
                            if (statsPuzzlesDiv) {
                                var hintControllerDiv = document.createElement('div');
                                hintControllerDiv.style.cssText = 'text-align:center;width:100%;margin:20px 0 0 0;padding:0;';
                                hintControllerDiv.id = 'hintControllerWrapper';

                                // Build the HTML directly - compact, centered button
                                var hintIconHTML = '<div id="' + hintIconId + '" style="display:inline-flex;background:rgba(218,165,32,0.15);border:2px double rgba(255,215,0,0.4);border-radius:4px;box-shadow:0px 0px 8px rgba(255,215,0,0.2),inset 0px 1px 2px rgba(255,255,255,0.1),inset 0px -1px 2px rgba(0,0,0,0.2);padding:4px 18px 4px 8px;height:32px;box-sizing:border-box;align-items:center;justify-content:center;gap:6px;margin-left:20px;cursor:pointer !important;overflow:visible !important;">' +
                                    '<span ' +
                                    'style="display:inline-block !important;width:32px !important;height:32px !important;overflow:visible !important;vertical-align:middle !important;line-height:0 !important;font-size:0 !important;margin:0 !important;padding:0 !important;position:relative !important;top:-8px !important;left:-10px !important;transition:transform 0.1s !important;flex-shrink:0 !important;"><div style="width:48px !important;height:48px !important;background-image:url(img/icons.png) !important;background-position:-' + (hintIconX * 48) + 'px -' + (hintIconY * 48) + 'px !important;background-size:auto !important;background-repeat:no-repeat !important;transform:scale(0.66) !important;transform-origin:center center !important;"></div></span>' +
                                    '<span style="display:inline-block !important;' +
                                    'font-size:12px !important;line-height:12px !important;' +
                                    'font-weight:bold !important;font-weight:700 !important;' +
                                    'color:#ccc !important;margin:0 !important;padding:0 !important;' +
                                    'text-shadow:0px 1px 0px #000,0px 0px 6px #000,0px 0px 3px #000 !important;white-space:nowrap !important;' +
                                    'font-family:inherit !important;">' +
                                    '<strong style="font-weight:bold !important;font-weight:700 !important;">Get a Hint</strong></span></div>';

                                hintControllerDiv.innerHTML = hintIconHTML;
                                statsPuzzlesDiv.appendChild(hintControllerDiv);
                            }

                            var hintButton = document.getElementById(hintIconId);

                            // Add hover effect
                            if (hintButton) {
                                var iconSpan = hintButton.querySelector('span');
                                var innerIcon = iconSpan ? iconSpan.querySelector('div') : null;
                                if (innerIcon) {
                                    hintButton.onmouseover = function() {
                                        if (innerIcon) innerIcon.style.transform = 'scale(1)';
                                    };
                                    hintButton.onmouseout = function() {
                                        if (innerIcon) innerIcon.style.transform = 'scale(0.66)';
                                    };
                                }
                            }

                            // tooltip and click on the entire button
                            if (hintButton && Game.attachTooltip && typeof window.CookieAge.hintRefillTooltip === 'function') {
                                Game.attachTooltip(hintButton, window.CookieAge.hintRefillTooltip);
                            }

                            if (window.CookieAge) {
                                var handleHintClick = function() {
                                    if (window.CookieAge && typeof window.CookieAge.showHintTrackSelection === 'function') {
                                        window.CookieAge.showHintTrackSelection();
                                    }
                                };
                                if (hintButton) {
                                    hintButton.onclick = handleHintClick;
                                }
                            }

                            // Attach dynamic tooltips to completed puzzle icons (checking for Shift key)
                            if (window.CookieAge && window.CookieAge.puzzleTooltips && Game.attachTooltip) {
                                if (!window.CookieAge._shiftTooltipHandlerAdded) {
                                    window.CookieAge._shiftTooltipHandlerAdded = true;
                                    var updatePuzzleTooltipOnShift = function(e) {
                                        // Only update if Shift key and tooltip is showing a puzzle
                                        if ((e.keyCode === 16 || e.key === 'Shift') && Game.tooltip && Game.tooltip.lock) {
                                            var tooltipElement = Game.tooltip.lock;
                                            if (typeof tooltipElement === 'string') {
                                                var element = document.getElementById(tooltipElement);
                                                if (element && window.CookieAge.puzzleTooltips && window.CookieAge.puzzleTooltips[tooltipElement]) {
                                                    Game.tooltip.dynamic = 1;
                                                    setTimeout(function() {
                                                        if (Game.tooltip && Game.tooltip.draw) {
                                                            Game.tooltip.draw();
                                                        }
                                                    }, 10);
                                                }
                                            } else if (tooltipElement && tooltipElement.id && window.CookieAge.puzzleTooltips && window.CookieAge.puzzleTooltips[tooltipElement.id]) {
                                                Game.tooltip.dynamic = 1;
                                                setTimeout(function() {
                                                    if (Game.tooltip && Game.tooltip.draw) {
                                                        Game.tooltip.draw();
                                                    }
                                                }, 10);
                                            }
                                        }
                                    };
                                    if (typeof document.addEventListener === 'function') {
                                        document.addEventListener('keydown', updatePuzzleTooltipOnShift);
                                        document.addEventListener('keyup', updatePuzzleTooltipOnShift);
                                    }
                                }

                                // Attach tooltips to elements
                                for (var tooltipIconId in window.CookieAge.puzzleTooltips) {
                                    var tooltipElement = document.getElementById(tooltipIconId);
                                    if (tooltipElement && window.CookieAge.puzzleTooltips[tooltipIconId]) {
                                        Game.attachTooltip(tooltipElement, window.CookieAge.puzzleTooltips[tooltipIconId]);
                                        // Pin tooltip to the icon bounds (vanilla crate behavior)
                                        if (typeof Game.setOnCrate === 'function') {
                                            tooltipElement.addEventListener('mouseenter', function(e) {
                                                Game.setOnCrate(e.currentTarget);
                                            });
                                            tooltipElement.addEventListener('mouseleave', function() {
                                                Game.setOnCrate(0);
                                            });
                                        }
                                        // dynamic flag on hover, so tooltip can update
                                        var originalOnMouseOver = tooltipElement.onmouseover;
                                        tooltipElement.onmouseover = function(original, el) {
                                            return function(e) {
                                                if (original) original.call(this, e);
                                                if (Game.tooltip && Game.tooltip.lock === el.id) {
                                                    Game.tooltip.dynamic = 1;
                                                }
                                            };
                                        }(originalOnMouseOver, tooltipElement);
                                    }
                                }
                            }
                        }
                    }

                    // annualized returns stat, only if upgrade purchased and section exists
                    var annualizedReturnsElement = document.getElementById('annualized-returns-stat');
                    if (annualizedReturnsElement) {
                        var annualizedReturnsText = getAnnualizedReturnsText();
                        if (annualizedReturnsText) {
                            annualizedReturnsElement.innerHTML = annualizedReturnsText;
                        }
                    }
                    var cookiesPerClickElement = document.getElementById('cookies-per-click-stat');
                    if (cookiesPerClickElement) {
                        var cookiesPerClickText = getCookiesPerClickText();
                        if (cookiesPerClickText) {
                            cookiesPerClickElement.innerHTML = cookiesPerClickText;
                        }
                    }

                }
            }

            return result;
        };
        return true;
    }

    // Centralized hook registration function
    function registerHook(hookType, callback, description) {
        if (!Game.registerHook) {
            console.warn('Game.registerHook not available for:', description);
            return false;
        }

        try {
            Game.registerHook(hookType, callback);
            return true;
        } catch (e) {
            console.error('Failed to register hook:', hookType, '-', description, e);
            return false;
        }
    }

    // Unified minigame configuration
    var minigameConfigs = [
        {
            buildingName: 'Javascript console', minigameName: 'Terminal',
            scriptUrl: terminalMinigameScriptUrl, scriptPattern: 'minigameTerminal.js',
            globalMiniKey: 'Terminal', globalInitKey: null,
            removeAchievementsKey: 'removeTerminalAchievements',
            jneDataKey: 'terminalSavedData', windowApiKey: 'TerminalMinigame',
            getPendingSave: function() { return pendingTerminalMinigameSave; },
            setPendingSave: function(v) { pendingTerminalMinigameSave = v; },
            scriptLoaded: false, isOpen: false, syncPending: false
        },
        {
            buildingName: 'Fractal engine', minigameName: 'Downline',
            scriptUrl: downlineMinigameScriptUrl, scriptPattern: 'minigameDownline.js',
            globalMiniKey: 'DownlineM', globalInitKey: 'initializeDownlineMinigame',
            removeAchievementsKey: 'removeDownlineAchievements',
            jneDataKey: 'downlineSavedData', windowApiKey: 'DownlineMinigame',
            getPendingSave: function() { return pendingDownlineMinigameSave; },
            setPendingSave: function(v) { pendingDownlineMinigameSave = v; },
            scriptLoaded: false, isOpen: false, syncPending: false
        },
        {
            buildingName: 'Alchemy lab', minigameName: 'Potions Class',
            scriptUrl: potionsMinigameScriptUrl, scriptPattern: 'minigamePotions.js',
            globalMiniKey: 'PotionsM', globalInitKey: 'initializePotionsMinigame',
            removeAchievementsKey: 'removePotionsAchievements',
            jneDataKey: 'potionsSavedData', windowApiKey: 'PotionsMinigame',
            getPendingSave: function() { return pendingPotionsMinigameSave; },
            setPendingSave: function(v) { pendingPotionsMinigameSave = v; },
            scriptLoaded: false, isOpen: false, syncPending: false
        },
        {
            buildingName: 'You', minigameName: 'Clone Escape',
            scriptUrl: clonesMinigameScriptUrl, scriptPattern: 'minigameClones.js',
            globalMiniKey: 'ClonesM', globalInitKey: 'initializeClonesMinigame',
            removeAchievementsKey: 'removeClonesAchievements',
            jneDataKey: 'clonesSavedData', windowApiKey: 'ClonesMinigame',
            getPendingSave: function() { return pendingClonesMinigameSave; },
            setPendingSave: function(v) { pendingClonesMinigameSave = v; },
            scriptLoaded: false, isOpen: false, syncPending: false
        }
    ];

    function _restoreMinigameOpenStates() {
        if (!Game.JNE) return;
        for (var i = 0; i < minigameConfigs.length; i++) {
            var cfg = minigameConfigs[i];
            var savedIsOpen = Game.JNE[cfg.jneDataKey + 'IsOpen'];
            if (typeof savedIsOpen === 'boolean') {
                cfg.isOpen = savedIsOpen;
            }
        }
    }

    function _getMinigameCfg(buildingName) {
        for (var i = 0; i < minigameConfigs.length; i++) {
            if (minigameConfigs[i].buildingName === buildingName) return minigameConfigs[i];
        }
        return null;
    }

    function _disableMinigame(cfg) {
        if (!Game || !Game.Objects || !Game.Objects[cfg.buildingName]) return;
        var b = Game.Objects[cfg.buildingName];
        // Save the current open/close state before disabling
        cfg.isOpen = !!b.onMinigame;
        if (!Game.JNE) Game.JNE = {};
        Game.JNE[cfg.jneDataKey + 'IsOpen'] = cfg.isOpen;
        if (b.onMinigame) {
            if (typeof b.switchMinigame === 'function') b.switchMinigame(false);
            else b.onMinigame = 0;
        }
        if (b.minigame) { b.minigame.effs = null; b.minigame._initialEffsSet = false; }
        b.minigameLoaded = false;
        b.minigame = null;
        // Hide the minigame button to prevent tooltip crash
        var buttonId = 'productMinigameButton' + b.id;
        var minigameButton = document.getElementById(buttonId);
        if (minigameButton) {
            minigameButton.style.display = 'none';
        }
    }

    function _enableMinigame(cfg) {
        if (Game.JNE && typeof Game.JNE[cfg.jneDataKey + 'IsOpen'] === 'boolean') {
            cfg.isOpen = Game.JNE[cfg.jneDataKey + 'IsOpen'];
        }
        _syncMinigame(cfg);
        var b = Game.Objects && Game.Objects[cfg.buildingName];
        if (b && b.id !== undefined && Game.ObjectsById && Game.ObjectsById[b.id] &&
            typeof Game.ObjectsById[b.id].draw === 'function') {
            Game.ObjectsById[b.id].draw();
        }
        // Restore open/close state after minigame loads
        var restoreAttempts = 0;
        var maxAttempts = 15;
        var savedIsOpen = cfg.isOpen;
        var buildingName = cfg.buildingName;
        var restoreState = function() {
            var b = Game.Objects && Game.Objects[buildingName];
            if (b && b.minigame && b.minigameLoaded) {
                // Minigame is loaded, restore the saved state
                if (savedIsOpen) {
                    if (typeof b.switchMinigame === 'function') {
                        b.switchMinigame(true);
                    } else if (b.minigame && typeof b.minigame.launch === 'function') {
                        b.minigame.launch();
                    } else {
                        b.onMinigame = 1;
                    }
                } else {
                    setTimeout(function() {
                        var b = Game.Objects && Game.Objects[buildingName];
                        if (b && typeof b.switchMinigame === 'function') {
                            b.switchMinigame(false);
                        } else if (b) {
                            b.onMinigame = 0;
                        }
                    }, 500);
                }
            } else if (b && !b.minigameLoaded && b.minigameUrl && restoreAttempts < maxAttempts) {
                restoreAttempts++;
                setTimeout(restoreState, 150);
            }
        };
        setTimeout(restoreState, 100);
    }

    function _syncMinigame(cfg) {
       if (!cfg) return;
        if (cfg.syncPending) return;
        cfg.syncPending = true;
        var b = Game.Objects && Game.Objects[cfg.buildingName];
        if (!!modSettings.enableMinigames) {
            _rebuildMinigame(cfg);
        } else {
            if (b) { b.minigame = null; b.minigameLoaded = false; b.minigameUrl = ''; b.onMinigame = 0; }
            if (b && b.id !== undefined && Game.ObjectsById && Game.ObjectsById[b.id] &&
                typeof Game.ObjectsById[b.id].draw === 'function') {
                Game.ObjectsById[b.id].draw();
            }
        }
        cfg.syncPending = false;
    }

    function _rebuildMinigame(cfg) {
        var b = Game.Objects && Game.Objects[cfg.buildingName];
        if (!b) return;
        // If script was loaded before but the minigame object is gone (e.g. after disable),
        // we need a full reload; the init function must run again to restore b.minigame.
        var needsFullReload = cfg.scriptLoaded && !b.minigame && !b.minigameLoaded && !b.minigameUrl;
        if (cfg.scriptLoaded && !needsFullReload) { syncAllMinigames(true); return; }
        // Full reload path
        cfg.scriptLoaded = false;
        b.minigame = null; b.minigameLoaded = false; b.minigameUrl = '';
        b.minigameName = ''; b.minigameLoading = false;
        if (cfg.globalMiniKey) window[cfg.globalMiniKey] = null;
        if (cfg.globalInitKey) window[cfg.globalInitKey] = null;
        var scripts = document.getElementsByTagName('script');
        for (var i = 0; i < scripts.length; i++) {
            if (scripts[i].src && scripts[i].src.indexOf(cfg.scriptPattern) !== -1) {
                scripts[i].parentNode.removeChild(scripts[i]); break;
            }
        }
        syncAllMinigames(true);
    }

    function syncAllMinigames(shouldShow) {
        if (!Game || !Game.Objects) return;
        var needsLoad = false;
        var effectsCleared = false;
        for (var i = 0; i < minigameConfigs.length; i++) {
            var cfg = minigameConfigs[i];
            var b = Game.Objects[cfg.buildingName];
            if (!b) continue;
            var urlMatches = (b.minigameUrl || '').indexOf(cfg.scriptUrl) === 0;
            if (shouldShow === urlMatches) continue;
            if (shouldShow) {
                b.minigameName = cfg.minigameName;
                b.minigameUrl = cfg.scriptUrl + '?v=' + Date.now();
                b.minigameLoading = false;
                // Remove the CC-assigned script element so Game.LoadMinigames() creates a fresh one
                var oldScript = document.getElementById('minigameScript-' + b.id);
                if (oldScript && oldScript.parentNode) { oldScript.parentNode.removeChild(oldScript); needsLoad = true; }
                if (!cfg.scriptLoaded) needsLoad = true;
            } else {
                b.minigameUrl = ''; b.minigameName = ''; b.minigameLoading = false;
                if (b.minigame && b.minigame.effs) { b.minigame.effs = null; effectsCleared = true; }
                if (b.minigame) b.minigame._initialEffsSet = false;
                b.minigameLoaded = false;
                b.minigame = null;
                if (Game.effs) Game.effs = {};
            }
        }
        if (needsLoad && typeof Game.LoadMinigames === 'function') {
            try {
                Game.LoadMinigames();
                for (var i = 0; i < minigameConfigs.length; i++) {
                    var cfg = minigameConfigs[i];
                    var b = Game.Objects[cfg.buildingName];
                    if (b && b.minigameUrl && b.minigameUrl.indexOf(cfg.scriptUrl) === 0) cfg.scriptLoaded = true;
                }
            } catch (e) { errorLog('Error loading minigames:', e); }
        }
        for (var i = 0; i < minigameConfigs.length; i++) {
            var b = Game.Objects[minigameConfigs[i].buildingName];
            if (b && typeof b.refresh === 'function') {
                try { b.refresh(); } catch (e) { errorLog('Error refreshing ' + minigameConfigs[i].buildingName + ':', e); }
            }
        }
        if (effectsCleared) Game.recalculateGains = 1;
    }

    // Named wrappers, kept for call-site compatibility
    function syncTerminalMinigameButtonWithSetting() { _syncMinigame(_getMinigameCfg('Javascript console')); }
    function syncDownlineMinigameButtonWithSetting() { _syncMinigame(_getMinigameCfg('Fractal engine')); }
    function syncPotionsMinigameButtonWithSetting()  { _syncMinigame(_getMinigameCfg('Alchemy lab')); }
    function syncClonesMinigameButtonWithSetting()   { _syncMinigame(_getMinigameCfg('You')); }

    // Generate public save/load APIs for each minigame from the config
    minigameConfigs.forEach(function(cfg) {
        if (window[cfg.windowApiKey]) return;
        var api = {
            getSaveData: function() { return cfg.getPendingSave() || ''; },
            applySaveData: function(s) {
                try {
                    if (typeof s !== 'string') return;
                    if (!Game.JNE) Game.JNE = {};
                    Game.JNE[cfg.jneDataKey] = s;
                    cfg.setPendingSave(s);
                    var b = Game.Objects && Game.Objects[cfg.buildingName];
                    if (s === '') {
                        // no saved run for this minigame a live session must reset rather than keep stale state,
                        if (b && b.minigameLoaded && b.minigame && typeof b.minigame.reset === 'function') {
                            b.minigame.reset(true);
                            if (typeof b.minigame.load === 'function') b.minigame.load('');
                        }
                        return;
                    }
                    if (b && b.minigameLoaded && b.minigame && typeof b.minigame.load === 'function') b.minigame.load(s);
                } catch (e) { errorLog(cfg.windowApiKey + '.applySaveData failed:', e && e.message ? e.message : e); }
            },
            writeCache: function(s) {
                if (typeof s !== 'string') s = '';
                if (!Game.JNE) Game.JNE = {};
                Game.JNE[cfg.jneDataKey] = s;
                cfg.setPendingSave(s);
            },
            requestSave: function() {
                try { requestModSave(false); } catch (e) { errorLog(cfg.windowApiKey + '.requestSave failed:', e && e.message ? e.message : e); }
            }
        };
        window[cfg.windowApiKey] = api;
    });

    // Downline has extra save/load/reset methods used by minigameDownline.js itself
    if (window.DownlineMinigame) {
        var _dl = window.DownlineMinigame;
        _dl.save  = function() { return _dl.getSaveData(); };
        _dl.load  = function(s) { _dl.writeCache(typeof s === 'string' ? s : ''); };
        _dl.reset = function(hard) { if (hard) { _dl.writeCache(''); } };
    }

    // Generic get/set save helpers used by mod.saveSystem
    function _getMinigameSaveString(cfg) {
        if (!cfg) return '';
        try {
            var b = Game.Objects && Game.Objects[cfg.buildingName];
            if (b && b.minigameLoaded && b.minigame && typeof b.minigame.save === 'function') b.minigame.save();
            var api = window[cfg.windowApiKey];
            if (api && typeof api.getSaveData === 'function') return api.getSaveData();
        } catch (e) { errorLog('Failed to get ' + cfg.minigameName + ' save data:', e && e.message ? e.message : e); }
        return cfg.getPendingSave() || '';
    }

    function _setMinigameSave(cfg, s) {
        if (!cfg) return;
        try {
            if (!Game.JNE) Game.JNE = {};
            Game.JNE[cfg.jneDataKey] = typeof s === 'string' ? s : '';
            cfg.setPendingSave(Game.JNE[cfg.jneDataKey]);
            var api = window[cfg.windowApiKey];
            if (api && typeof api.applySaveData === 'function') { api.applySaveData(Game.JNE[cfg.jneDataKey]); return; }
            var b = Game.Objects && Game.Objects[cfg.buildingName];
            if (b && b.minigameLoaded && b.minigame && typeof b.minigame.load === 'function') b.minigame.load(Game.JNE[cfg.jneDataKey]);
        } catch (e) { errorLog(cfg.minigameName + ' setSaveData failed:', e && e.message ? e.message : e); }
    }

    function getTerminalMinigameSaveString()     { return _getMinigameSaveString(_getMinigameCfg('Javascript console')); }
    function getDownlineMinigameSaveString()     { return _getMinigameSaveString(_getMinigameCfg('Fractal engine')); }
    function getPotionsMinigameSaveString()      { return _getMinigameSaveString(_getMinigameCfg('Alchemy lab')); }
    function getClonesMinigameSaveString()       { return _getMinigameSaveString(_getMinigameCfg('You')); }
    function setTerminalMinigameSave(s)          { _setMinigameSave(_getMinigameCfg('Javascript console'), s); }
    function setDownlineMinigameSave(s)          { _setMinigameSave(_getMinigameCfg('Fractal engine'), s); }
    function setPotionsMinigameSave(s)           { _setMinigameSave(_getMinigameCfg('Alchemy lab'), s); }
    function setClonesMinigameSave(s)            { _setMinigameSave(_getMinigameCfg('You'), s); }
    // hand every minigame its saved string; '' (no data) resets it
    function applyMinigameSaves(data) {
        var str = function(v) { return typeof v === 'string' ? v : ''; };
        setTerminalMinigameSave(str(data.terminal));
        setDownlineMinigameSave(str(data.downlineMinigame));
        setPotionsMinigameSave(str(data.potionsMinigame));
        setClonesMinigameSave(str(data.clonesMinigame));
    }

    function getHeavenlyUpgradesSaveString() {
        try {
            // Race-condition guard
            if (Game.JNE && Game.JNE._isRestoringData) {
                return JSON.stringify(Game.JNE.heavenlyUpgradesSavedData || {});
            }
            if (Game.JNE && Game.JNE.HeavenlyUpgrades &&
                typeof Game.JNE.HeavenlyUpgrades.initialized === 'function' &&
                !Game.JNE.HeavenlyUpgrades.initialized()) {
                return JSON.stringify(Game.JNE.heavenlyUpgradesSavedData || {});
            }

                // Use the new getSaveData function if available
                if (Game.JNE && Game.JNE.HeavenlyUpgrades && typeof Game.JNE.HeavenlyUpgrades.getSaveData === 'function') {
                    if (typeof window.saveHeavenlyUpgradesData === 'function') {
                        window.saveHeavenlyUpgradesData();
                    }
                    var saveData = Game.JNE.heavenlyUpgradesSavedData;
                    return JSON.stringify(saveData);
                }
                // Fallback to old method
            if (!Game.JNE || !Game.JNE.heavenlyUpgradesSavedData) {
                return '';
            }
            return JSON.stringify(Game.JNE.heavenlyUpgradesSavedData);
        } catch (e) {
            errorLog('Failed to get Heavenly Upgrades save data:', e && e.message ? e.message : e);
            return '';
        }
    }

    function setHeavenlyUpgradesSave(serializedState) {
        try {
            if (!Game.JNE) Game.JNE = {};

            // Preserve existing data if we're not getting valid new data
            var existingData = Game.JNE.heavenlyUpgradesSavedData;

            // only a block parsed from the save file may remove upgrades on load
            Game.JNE._huFileBlock = null;

            if (typeof serializedState === 'string' && serializedState !== '') {
                try {
                    var newData = JSON.parse(serializedState);
                    // Only replace if we got valid new data
                    if (newData && typeof newData === 'object') {
                        Game.JNE.heavenlyUpgradesSavedData = newData;
                        if (newData.version && Array.isArray(newData.boughtUpgrades)) Game.JNE._huFileBlock = newData;
                    } else if (existingData) {
                        // Keep existing data if new data is invalid
                                            } else {
                        Game.JNE.heavenlyUpgradesSavedData = {};
                    }
                } catch (e) {
                    errorLog('Failed to parse Heavenly Upgrades save data:', e && e.message ? e.message : e);
                    // Keep existing data if parsing failed
                    if (existingData) {
                                            } else {
                        Game.JNE.heavenlyUpgradesSavedData = {};
                    }
                }
            } else if (serializedState === '') {
                // Empty string means clear the data
                Game.JNE.heavenlyUpgradesSavedData = {};
            } else if (existingData) {
                // Keep existing data for any other case
                            } else {
                Game.JNE.heavenlyUpgradesSavedData = {};
            }
        } catch (e) {
            errorLog('Failed to set Heavenly Upgrades save data:', e && e.message ? e.message : e);
        }
    }

    // Lump discrepancy patch - keeps sugar lump timers consistent across load/harvest/click
    //Borrowed logic from Spiced Cookies mod, which is no longer being updated or maintained.
    function applyLumpDiscrepancyPatch() {
        if (!Game || typeof Game !== 'object') return false;

        //"trick" CYOL into thinking the patch is applied from Spice Cookies since CYOL is still updated and used
        if (!window.Spice) window.Spice = {};
        if (!window.Spice.settings) window.Spice.settings = {};
        window.Spice.settings.patchDiscrepancy = true;

        if (Game.loadLumps && !Game.loadLumps._lumpPatchApplied) {
            if (!Game._jneOriginalLoadLumps) Game._jneOriginalLoadLumps = Game.loadLumps;
            Game.loadLumps = function() {
                var hadLumpT = (typeof Game.lumpT !== 'undefined');
                var result = Game._jneOriginalLoadLumps.apply(this, arguments);
                // Keep vanilla's offline catch-up lumpT; only undo a spurious lumpT on a fresh game
                if (!hadLumpT && typeof Game.lumpT !== 'undefined') delete Game.lumpT;
                // what this catch-up used, for reconcileStartupLumps on imports
                if (Game.JNE) Game.JNE._lumpLoadSeen = { at: Date.now(), ov: Game.lumpOverripeAge, lumpT: Game.lumpT };
                return result;
            };
            Game.loadLumps._lumpPatchApplied = true;
        }

        if (Game.harvestLumps && !Game._jneLumpDiscrepancyPatched) {
            Game._jneLumpDiscrepancyPatched = true;
            if (!Game._jneOriginalHarvestLumps) Game._jneOriginalHarvestLumps = Game.harvestLumps;
            Game.harvestLumps = function() {
                var oldLumpT = Game.lumpT;
                var result = Game._jneOriginalHarvestLumps.apply(this, arguments);
                if (Game.lumpOverripeAge && Game.lumpOverripeAge > 0 && typeof oldLumpT === 'number') {
                    var harvestedAmount = Math.floor((Date.now() - oldLumpT) / Game.lumpOverripeAge);
                    if (harvestedAmount > 0) {
                        // Multiple overripe periods - adjust lumpT to account for all harvested
                        // floor the base: saves store floor(lumpT), so the predictor and a reload must agree on the seed
                        Game.lumpT = Math.floor(oldLumpT) + (Game.lumpOverripeAge * harvestedAmount);
                    } else {
                        // Just harvested (not overripe) - reset timer to now
                        Game.lumpT = Date.now();
                    }
                } else if (typeof Game.lumpT === 'undefined') {
                    Game.lumpT = Date.now();
                }

                if (Game.Has && Game.Has('Sugar predictor') && Game.calculateLumpPredictions) {
                    setTimeout(function() {
                        Game.calculateLumpPredictions(true);
                    }, 0);
                }

                return result;
            };
            Game.harvestLumps._lumpPatchApplied = true;
        }

        if (Game.clickLump && !Game.clickLump._lumpPatchApplied) {
            if (!Game._jneOriginalClickLump) Game._jneOriginalClickLump = Game.clickLump;
            Game.clickLump = function() {
                var result = Game._jneOriginalClickLump.apply(this, arguments);
                return result;
            };
            Game.clickLump._lumpPatchApplied = true;
        }

        return true;
    }

    function setupZodiacEffModifiers() {
        if (!Game.eff || Game.eff._jneZodiacEffHooked) return;
        if (!Game._jneZodiacOriginalEff) Game._jneZodiacOriginalEff = Game.eff;
        Game.eff = function(what) {
            var val = Game._jneZodiacOriginalEff.apply(this, arguments);
            if (Game.season !== 'lunarnewyear') return val;
            var zodiac = Game.JNE && Game.JNE.getCurrentLunarZodiac ? Game.JNE.getCurrentLunarZodiac() : null;
            if (!zodiac) return val;
            var mult = Game.JNE && Game.JNE.getZodiacEffectMultiplier ? Game.JNE.getZodiacEffectMultiplier() : 1;
            if (what === 'wrinklerEat'        && zodiac.animal === 'Snake')  val *= 1 + (0.05 * mult);
            if (what === 'upgradeCost'        && zodiac.animal === 'Ox')     val *= 1 - (0.05 * mult);
            if (what === 'buildingCost'       && zodiac.animal === 'Ox')     val *= 1 - (0.05 * mult);
            if (what === 'itemDrops'          && zodiac.animal === 'Rat')    val *= 1 + (0.15 * mult);
            if (what === 'click'              && zodiac.animal === 'Tiger')  val *= 1 + (0.10 * mult);
            if (what === 'goldenCookieFreq'   && zodiac.animal === 'Pig')    val *= 1 + (0.07 * mult);
            if (what === 'milk'               && zodiac.animal === 'Rabbit') val *= 1 + (0.01 * mult);
            return val;
        };
        Game.eff._jneZodiacEffHooked = true;
        if (Game.registerHook && !Game._jneSeasonEndHooked) {
            Game.registerHook('check', function() {
                if (Game._jneWasLNY && Game.season !== 'lunarnewyear') {
                    Game.storeToRefresh = 1;
                    Game.upgradesToRebuild = 1;
                }
                Game._jneWasLNY = Game.season === 'lunarnewyear';
                if (Game.season !== 'lunarnewyear') Game.JNE.lunarZodiacLocked = null;
                else getCurrentLunarZodiac();
            }, 'JNE season end price refresh');
            Game._jneSeasonEndHooked = true;
        }
    }

    // Thanksgiving golden cookie art (128px on web, 96px on Steam)
    function injectGoldenInitFunc() {
        var g = Game.shimmerTypes && Game.shimmerTypes['golden'];
        if (!g || g._jneInitInjected || !g.initFunc) return;
        var marker = 'me.x=Math.floor(Math.random()*Math.max(0,(Game.bounds.right-300)';
        var setImage = "me.l.style.backgroundImage='url('+bgPic+')';";
        var setShow = "me.l.style.opacity='0';";
        var str = g.initFunc.toString();
        if (str.indexOf(marker) < 0 || str.indexOf(setImage) < 0 || str.indexOf(setShow) < 0) return;
        var pick = "if(Game.season==='thanksgiving'){bgPic=window.jneArt('coupons');picX=Math.floor(Math.random()*4);picY=me.wrath?1:0;if(typeof picW!=='undefined'){picW=128;picH=128;}}\n";
        var size = "if(Game.season==='thanksgiving'){var cw=parseInt(me.l.style.width,10);me.l.style.backgroundSize=(4*cw)+'px '+(2*cw)+'px';me.l.style.backgroundPosition=(-picX*cw)+'px '+(-picY*cw)+'px';}\n";
        str = str.replace(setShow, size + setShow).replace(marker, pick + marker);
        try { g.initFunc = (0, eval)('(' + str + ')'); g._jneInitInjected = true; }
        catch (e) { console.error('JNE: golden initFunc injection failed', e); }
    }

    // Inject JNE modifications into the vanilla golden cookie popFunc. must run before any external script wraps popFunc.
    function injectGoldenPopFunc() {
        if (!Game.shimmerTypes || !Game.shimmerTypes['golden']) return;

        // skip if already injected
        if (Game.shimmerTypes['golden']._effectInjected) return;

        var originalPopFunc = Game.shimmerTypes['golden'].popFunc;
        if (!originalPopFunc) return;

        // use captured original to avoid re-injecting into modified code
        if (Game.shimmerTypes['golden']._jneOrigPopFunc) {
            originalPopFunc = Game.shimmerTypes['golden']._jneOrigPopFunc;
        }

        try {
            var str = originalPopFunc.toString();

            // === JNE CORE MODIFICATIONS ===

            // only magic-summoned golden cookies (potions, grimoire) carry _jneMagic; natural and predictor-forced ones do not
            var sweetSorcery = "//JNE_CORE\n" +
                                "if(me._jneMagic&&!me._predictionMode&&Game.Achievements['Sweet Sorcery']&&!Game.Achievements['Sweet Sorcery'].won){Game.Win('Sweet Sorcery');}\n" +
                                "//JNE_CORE_END\n";

            var effectDurMod = "//JNE_CORE\n" +
                                "if(Game.Has('Order of the Shining Spoon')){effectDurMod*=1.05;}\n" +
                                "if(Game.Has('Order of the Cookie Eclipse')){effectDurMod*=1.05;}\n" +
                                "if(Game.Has('Order of the Eternal Cookie')){effectDurMod*=1.05;}\n" +
                                "//JNE_CORE_END\n";

            var mult = "//JNE_CORE\n" +
                        "if(Game.Has('Order of the Shining Spoon')){mult*=1.05;}\n" +
                        "if(Game.Has('Order of the Cookie Eclipse')){mult*=1.05;}\n" +
                        "if(Game.Has('Order of the Eternal Cookie')){mult*=1.05;}\n" +
                        "//JNE_CORE_END\n";

            var zodiacGC = "//JNE_CORE\n" +
                           "if(Game.season==='lunarnewyear'&&me.wrath===0&&!me._predictionMode){" +
                           "var _jneZodiac=Game.JNE&&Game.JNE.getCurrentLunarZodiac?Game.JNE.getCurrentLunarZodiac():null;" +
                           "if(_jneZodiac){" +
                           "var _jneMult=Game.JNE&&Game.JNE.getZodiacEffectMultiplier?Game.JNE.getZodiacEffectMultiplier():1;" +
                           "if(_jneZodiac.animal==='Dragon'&&Math.random()<0.05*_jneMult){list.push('dragonflight');}" +
                           "if(_jneZodiac.animal==='Horse'&&Math.random()<0.05*_jneMult){list.push('dragon harvest');}" +
                           "}" +
                           "}\n" +
                           "//JNE_CORE_END\n";

            var improvedChains = "//JNE_IMPROVED_CHAINS\n" +
                "if(Game.Has('Improved cookie chains')&&!me._predictionMode){" +
                "if (this.chain==0) this.totalFromChain=0;" +
                "this.chain++;" +
                "var digit=me.wrath?6:7;" +
                "var maxPayout=Math.min(Game.cookiesPs*60*60*6,Game.cookies*0.5)*mult;" +
                "if (this.chain==1){" +
                "var finalLevel=Math.floor(Math.log(maxPayout*9/digit/mult)/Math.LN10);" +
                "var idealStart=Math.max(0,finalLevel-7);" +
                "var vanillaStart=Math.max(0,Math.ceil(Math.log(Game.cookies)/Math.LN10)-10);" +
                "this.chain+=Math.min(vanillaStart,idealStart);" +
                "}" +
                "var moni=Math.max(digit,Math.min(Math.floor(1/9*Math.pow(10,this.chain)*digit*mult),maxPayout));" +
                "var nextMoni=Math.max(digit,Math.min(Math.floor(1/9*Math.pow(10,this.chain+1)*digit*mult),maxPayout));" +
                "var randomBreak=Math.random()<0.01;" +
                "var maxPayoutReached=nextMoni>=maxPayout;" +
                "if (maxPayoutReached&&!randomBreak) moni=maxPayout;" +
                "this.totalFromChain+=moni;" +
                "if (randomBreak||maxPayoutReached){" +
                "this.chain=0;" +
                "}" +
                "if (this.chain>0){" +
                "this.minTime=this.getMinTime(me);" +
                "this.maxTime=this.getMaxTime(me);" +
                "this.time=0;" +
                "}" +
                "}" +
                "//JNE_IMPROVED_CHAINS_END\n";

            // === POTIONS MINIGAME MODIFICATIONS ===
            var potionsMod = "//JNE_POTIONS\n" +
                // Cordial of Tyche + Vapor of Luck effect pool modification
                "var _jneTyche=Game.hasBuff('Cordial of Tyche'),_jneTycheCurse=Game.hasBuff('Cordial of Tyche (misbrewed)');" +
                "var _jneVaporCurse=Game.hasBuff('Vapor of Luck (misbrewed)')&&me.wrath===0&&!me._predictionMode;" +
                "var _jneModTyche=(_jneTyche||_jneTycheCurse)&&me.wrath===0&&!me._predictionMode;" +
                "if(_jneModTyche||_jneVaporCurse){" +
                    "var _jneOrigChoose=window.choose;" +
                    "window.choose=function(arr){" +
                        "window.choose=_jneOrigChoose;" +
                        "if(_jneTyche&&Math.random()<0.3){" +
                            "var fc=0,mc=0;" +
                            "for(var i=0;i<arr.length;i++){if(arr[i]==='frenzy')fc++;if(arr[i]==='multiply cookies')mc++;}" +
                            "if(arr.length-fc-mc>=1){" +
                                "var fi=arr.indexOf('frenzy');while(fi!==-1){arr.splice(fi,1);fi=arr.indexOf('frenzy');}" +
                                "var mi=arr.indexOf('multiply cookies');while(mi!==-1){arr.splice(mi,1);mi=arr.indexOf('multiply cookies');}" +
                            "}" +
                        "}" +
                        "if(_jneTycheCurse&&Math.random()<0.3){" +
                            "if(arr.indexOf('frenzy')!==-1)arr.push('frenzy');" +
                            "if(arr.indexOf('multiply cookies')!==-1)arr.push('multiply cookies');" +
                        "}" +
                        "if(_jneVaporCurse&&Math.random()<0.5){" +
                            "if(arr.indexOf('frenzy')!==-1)arr.push('frenzy');" +
                            "if(arr.indexOf('multiply cookies')!==-1)arr.push('multiply cookies');" +
                        "}" +
                        "return _jneOrigChoose(arr);" +
                    "};" +
                "}" +
                // Corruption of Sin - Ruin penalty reduction
                "var _jneCorrupt=Game.hasBuff('Corruption of Sin'),_jneCorruptCurse=Game.hasBuff('Corruption of Sin (misbrewed)');" +
                "var _jneOrigSpend,_jneOrigPopup,_jnePower=1;" +
                "if(_jneCorrupt||_jneCorruptCurse){" +
                    "_jnePower=_jneCorrupt?0.5:1.5;" +
                    "_jneOrigSpend=Game.Spend;_jneOrigPopup=Game.Popup;" +
                    "Game.Spend=function(amt){" +
                        "var expected=Math.min(Game.cookies*0.05,Game.cookiesPs*60*10)+13;" +
                        "if(Math.abs(amt-expected)<1)amt=amt*_jnePower;" +
                        "_jneOrigSpend.call(this,amt);" +
                    "};" +
                    "Game.Popup=function(txt,x,y){" +
                        "if(txt&&txt.indexOf('Ruin!')!==-1){" +
                            "var m=txt.match(/Lost\\s+([\\d.eE+]+)/);" +
                            "if(m){txt=txt.replace(m[1],Beautify(parseFloat(m[1])*_jnePower));}" +
                        "}" +
                        "_jneOrigPopup.call(this,txt,x,y);" +
                    "};" +
                "}" +
                // Hydrosol of Refraction - golden cookie echo
                "var _jneHydrosol=Game.hasBuff('Hydrosol of Refraction')&&me.force!=='cookie storm drop'&&!me._predictionMode&&this.chain==0;" +
                "if(_jneHydrosol&&Math.random()<0.3){" +
                    "var _jneEcho=new Game.shimmer('golden',{},1);" +
                "}" +
                "//JNE_POTIONS_END\n";

            // === SELFISHNESS GOD TRACKING ===
            var selfishnessMod = "//JNE_SELFISHNESS\n" +
                "var M=Game.Objects['Temple']&&Game.Objects['Temple'].minigame;" +
                "if(M&&M.gods&&M.gods['selfishness']&&Game.hasGod('selfishness')&&me&&me.type==='golden'&&!me._predictionMode){" +
                    "if(!(me.force==='cookie storm drop'||(me.forceObj&&me.forceObj.type==='cookie storm drop'))){" +
                        "if(!me._jneSelfishnessCounted){" +
                            "me._jneSelfishnessCounted=true;" +
                            "M._selfishnessClickCount=(M._selfishnessClickCount||0)+1;" +
                            "Game.recalculateGains=true;" +
                        "}" +
                    "}" +
                "}" +
                "//JNE_SELFISHNESS_END\n";

            // === WRATH COOKIE TRACKING ===
            var wrathMod = "//JNE_WRATH\n" +
                "if(me.spawnLead&&me.wrath&&me.type!=='cookie storm drop'){" +
                    "if(!window.JNE_lifetimeData){window.JNE_lifetimeData={wrathCookiesClicked:0};}" +
                    "window.JNE_lifetimeData.wrathCookiesClicked++;" +
                "}" +
                "//JNE_WRATH_END\n";

            // === COOKIE AGE  TRACKING ===
            var stormDevotionMod = "//JNE_STORM_DEVOTION\n" +
                "var _jneStormTrack=Game.JNE&&Game.JNE._stormDevotionTracking;" +
                "if(_jneStormTrack&&_jneStormTrack.stormActive){" +
                    "if(me.force==='cookie storm drop'||(Game.hasBuff('Cookie storm')&&me.forceObj&&me.forceObj.type==='cookie storm drop')){" +
                        "_jneStormTrack.stormCookiesClicked++;" +
                    "}" +
                "}" +
                "//JNE_STORM_DEVOTION_END\n";

            var pactRoll = function(v) {
                return "if(me.wrath>0&&" + v + "!='blood frenzy'&&this.chain==0&&!me.force&&Game.Has('Pact with the devil')){" +
                    "var _jneW=0;for(var _jneI=0;_jneI<Game.wrinklers.length;_jneI++)if(Game.wrinklers[_jneI].phase>0)_jneW++;" +
                    "if(Math.random()<_jneW*0.0075)" + v + "='blood frenzy';" +
                "}";
            };

            var predictorMod = "//JNE_PREDICTOR\n" +
                "if(me._predictionMode){" +
                    "var _savedLast=this.last,_savedChain=this.chain,_savedTotal=this.totalFromChain;" +
                    "var _origs={gainBuff:Game.gainBuff,Earn:Game.Earn,Spend:Game.Spend,Popup:Game.Popup,SparkleAt:Game.SparkleAt,DropEgg:Game.DropEgg,Win:Game.Win,Unlock:Game.Unlock,gainLumps:Game.gainLumps,killBuff:Game.killBuff,useSwap:Game.useSwap,forceUnslotGod:Game.forceUnslotGod,PlaySound:typeof PlaySound==='function'?PlaySound:null};" +
                    "var _noop=function(){};var _noopNull=function(){return null;};" +
                    "Game.gainBuff=_noopNull;Game.Earn=_noop;Game.Spend=_noop;Game.Popup=_noop;Game.SparkleAt=_noop;Game.DropEgg=_noop;Game.Win=_noop;Game.Unlock=_noop;Game.gainLumps=_noop;Game.killBuff=_noop;if(Game.useSwap)Game.useSwap=_noop;if(Game.forceUnslotGod)Game.forceUnslotGod=_noop;if(_origs.PlaySound)window.PlaySound=_noop;" +
                    "var _captured=null;" +
                    "try{Game.shimmerTypes['golden']._jneOrigPopFunc.call(this,me);_captured=this.last||null;}catch(e){console.error('[JNE] Prediction error:',e);}finally{" +
                        "Game.gainBuff=_origs.gainBuff;Game.Earn=_origs.Earn;Game.Spend=_origs.Spend;Game.Popup=_origs.Popup;Game.SparkleAt=_origs.SparkleAt;Game.DropEgg=_origs.DropEgg;Game.Win=_origs.Win;Game.Unlock=_origs.Unlock;Game.gainLumps=_origs.gainLumps;Game.killBuff=_origs.killBuff;if(Game.useSwap)Game.useSwap=_origs.useSwap;if(Game.forceUnslotGod)Game.forceUnslotGod=_origs.forceUnslotGod;if(_origs.PlaySound)window.PlaySound=_origs.PlaySound;" +
                        "this.last=_savedLast;this.chain=_savedChain;this.totalFromChain=_savedTotal;" +
                    "}" +
                    pactRoll('_captured') + "me._predictedChoice=_captured;return;" +
                "}" +
                "//JNE_PREDICTOR_END\n";

            // === CLEANUP + REAGENT DROPS ===
            var endMod = "//JNE_CLEANUP\n" +
                "var _jneOrigSpend=typeof _jneOrigSpend!=='undefined'?_jneOrigSpend:null;" +
                "var _jneOrigPopup=typeof _jneOrigPopup!=='undefined'?_jneOrigPopup:null;" +
                "if(_jneOrigSpend)Game.Spend=_jneOrigSpend;" +
                "if(_jneOrigPopup)Game.Popup=_jneOrigPopup;" +
                "if(typeof PotionsM!=='undefined'&&PotionsM&&PotionsM.reagentRollOne&&PotionsM.G&&PotionsM.G.reagents&&!me._predictionMode){" +
                    "var _jneIsWrath=me.wrath>0;" +
                    "var _jneSeason=Game.season||'';" +
                    "var _jneCands=[];" +
                    "if(_jneIsWrath&&(PotionsM.G.reagents['wrath_sugar']||0)<5)_jneCands.push('wrath_sugar');" +
                    "if(!_jneIsWrath&&(PotionsM.G.reagents['golden_flour']||0)<5)_jneCands.push('golden_flour');" +
                    "if(_jneSeason==='easter'&&(PotionsM.G.reagents['rabbit_feet']||0)<5)_jneCands.push('rabbit_feet');" +
                    "if(_jneSeason==='halloween'&&(PotionsM.G.reagents['cats_whiskers']||0)<5)_jneCands.push('cats_whiskers');" +
                    "if(_jneSeason==='thanksgiving'&&(PotionsM.G.reagents['extract_of_entrepreneurship']||0)<5&&PotionsM.reagentRoll('extract_of_entrepreneurship',0.15))PotionsM._addReagent('extract_of_entrepreneurship',1,'coupon');" +
                    "if(_jneCands.length>0)PotionsM.reagentRollOne(_jneCands,'shimmer');" +
                "}" +
                "if(!me._predictionMode&&Game.JNE&&Game.JNE.rollCoupon)Game.JNE.rollCoupon(me.forceObj&&me.forceObj.type==='cookie storm drop'?0.01:0.03);" +
                "//JNE_END\n";

            // Apply modifications using exact vanilla patterns
            str = str.replace("Game.gainLumps(1);", "Game.gainLumps(1);\n" + sweetSorcery);
            str = str.replace("var effectDurMod=1;", "var effectDurMod=1;\n" + effectDurMod);
            str = str.replace("var mult=1;", "var mult=1;\n" + mult);

            // Inject at function start after opening brace
            // Match vanilla format: function(me)\n\t\t\t\t{
            var funcStartRegex = /function\(me\)\s*[\n\r\s]*\{/;
            str = str.replace(funcStartRegex, "function(me){\n" + selfishnessMod + wrathMod + stormDevotionMod + predictorMod + potionsMod);

            // Inject zodiacGC after var list=[] (exact vanilla pattern)
            str = str.replace("var list=[];", "var list=[];\n" + zodiacGC);

            str = str.replace("var choice=choose(list);", "var choice=choose(list);\n//JNE_PACT\n" + pactRoll('choice') + "\n//JNE_PACT_END\n");

            str = str.replace("if (Game.Objects[i].amount>=10) list.push(Game.Objects[i].id);", "if (Game.Objects[i].amount>=10) {var _jneN=10;if(Game.Has('Unique buildings')&&Game.hasBuff(((Game.goldenCookieBuildingBuffs||{})[Game.Objects[i].name]||[])[0]))_jneN=9;for(var _jneK=0;_jneK<_jneN;_jneK++)list.push(Game.Objects[i].id);}");
            str = str.replace("if (Game.canLumps() && Math.random()<0.0005) list.push('free sugar lump');", "if (Game.canLumps() && Math.random()<0.0005*(Game.Has('Even sweeter')?1.5:1)) list.push('free sugar lump');");

            // Replace vanilla chain cookie block using regex with flexible whitespace
            // Match entire vanilla chain block from else if to closing brace
            var chainRegex = /else\s+if\s*\(\s*choice\s*==\s*['"]chain cookie['"]\s*\)\s*\{[\s\S]*?Game\.Earn\(moni\);[\s\S]*?\}/;
            str = str.replace(chainRegex, "else if (choice=='chain cookie'){" + improvedChains + "if(!Game.Has('Improved cookie chains')||me._predictionMode){if (this.chain==0) this.totalFromChain=0;this.chain++;var digit=me.wrath?6:7;if (this.chain==1)this.chain+=Math.max(0,Math.ceil(Math.log(Game.cookies)/Math.LN10)-10);var maxPayout=Math.min(Game.cookiesPs*60*60*6,Game.cookies*0.5)*mult;var moni=Math.max(digit,Math.min(Math.floor(1/9*Math.pow(10,this.chain)*digit*mult),maxPayout));var nextMoni=Math.max(digit,Math.min(Math.floor(1/9*Math.pow(10,this.chain+1)*digit*mult),maxPayout));this.totalFromChain+=moni;if (Math.random()<0.01 || nextMoni>=maxPayout){this.chain=0;popup=loc(\"Cookie chain\")+'<br><small>'+loc(\"+%1!\",loc(\"%1 cookie\",LBeautify(moni)))+'<br>'+loc(\"Cookie chain over. You made %1.\",loc(\"%1 cookie\",LBeautify(this.totalFromChain)))+'</small>';}else{popup=loc(\"Cookie chain\")+'<br><small>'+loc(\"+%1!\",loc(\"%1 cookie\",LBeautify(moni)))+'</small>';}Game.Earn(moni);}else{if (randomBreak||maxPayoutReached){this.chain=0;popup=loc(\"Cookie chain\")+'<br><small>'+loc(\"+%1!\",loc(\"%1 cookie\",LBeautify(moni)))+'<br>'+loc(\"Cookie chain over. You made %1.\",loc(\"%1 cookie\",LBeautify(this.totalFromChain)))+'</small>';}else{popup=loc(\"Cookie chain\")+'<br><small>'+loc(\"+%1!\",loc(\"%1 cookie\",LBeautify(moni)))+'</small>';}Game.Earn(moni);}}");

            // Inject at function end before closing brace (find the last brace in the function)
            var lastBraceIndex = str.lastIndexOf('}');
            if (lastBraceIndex !== -1) {
                str = str.substring(0, lastBraceIndex) + '\n' + endMod + '\n' + str.substring(lastBraceIndex);
            }

            Game.shimmerTypes['golden']._jneOrigPopFunc = originalPopFunc; // Captured before eval for predictor mode
            Game.shimmerTypes['golden'].popFunc = (0, eval)('(' + str + ')');
            window.JNE_lifetimeData = lifetimeData;
            Game.shimmerTypes['golden']._effectInjected = true;
            Game._improvedChainsHandled = true;
        } catch (error) {
            console.error('JNE: Error injecting popFunc modifications:', error);
        }
    }

    // Global flag to prevent hooks from being registered multiple times
    var hooksRegistered = false;

    function registerAllHooks() {
        if (hooksRegistered) {
            return;
        }
        hooksRegistered = true;

        registerHook('logic', function() {
            if (!Game || !Game.Objects) return;

            for (var i = 0; i < minigameConfigs.length; i++) {
                var cfg = minigameConfigs[i];
                var b = Game.Objects[cfg.buildingName];
                if (!b) continue;

                var isOpen = !!b.onMinigame;
                if (cfg) cfg.isOpen = isOpen;
                // Only update saved state when minigame is loaded and not during save loading
                if (b.minigameLoaded && !Game.JNE.isLoadingFromSave) {
                    if (!Game.JNE) Game.JNE = {};
                    if (Game.JNE[cfg.jneDataKey + 'IsOpen'] !== isOpen) {
                        Game.JNE[cfg.jneDataKey + 'IsOpen'] = isOpen;
                    }
                }

                if (!modSettings.enableMinigames && isOpen && b.minigame && typeof b.minigame.close === 'function') {
                    try {
                        b.minigame.close();
                    } catch (e) {}
                    b.onMinigame = 0;
                    if (cfg) cfg.isOpen = false;
                }

                var shouldShow = !!modSettings.enableMinigames;
                var urlMatches = (b.minigameUrl || '').indexOf(cfg.scriptUrl) === 0;

                if (shouldShow !== urlMatches && cfg && !cfg.syncPending) {
                    if (cfg.buildingName === 'Javascript console') syncTerminalMinigameButtonWithSetting();
                    else if (cfg.buildingName === 'Fractal engine') syncDownlineMinigameButtonWithSetting();
                    else if (cfg.buildingName === 'Alchemy lab') syncPotionsMinigameButtonWithSetting();
                    else if (cfg.buildingName === 'You') syncClonesMinigameButtonWithSetting();
                }
            }
        }, 'Monitor all minigame states');

        // Track zodiac hour timer for "Everything everywhere all at once" achievement
        registerHook('check', function() {
            if (!Game.JNE || !Game.JNE.enableExtraSeasons) return;
            if (Game.season !== 'lunarnewyear') {
                modTracking.currentZodiacStartTime = 0;
                return;
            }
            var zodiac = Game.JNE && typeof Game.JNE.getCurrentLunarZodiac === 'function' ? Game.JNE.getCurrentLunarZodiac() : null;
            if (!zodiac) return;
            var animal = zodiac.animal;
            // If timer is 0 or zodiac changed (detected by recalculating expected zodiac for current seasonUses), reset timer
            if (modTracking.currentZodiacStartTime === 0) {
                modTracking.currentZodiacStartTime = Date.now();
            }
            var elapsed = Date.now() - modTracking.currentZodiacStartTime;
            if (elapsed >= 7200000) { // 2 hours in ms
                markZodiacVisited(animal);
                modTracking.currentZodiacStartTime = 0; // reset after awarding
            }
        }, 'Track zodiac hour visits');

        // Seasonal reindeer tracking - award immediately on pop
        if (Game.shimmerTypes && Game.shimmerTypes['reindeer']) {
            var originalReindeerPop = Game.shimmerTypes['reindeer'].popFunc;
            if (originalReindeerPop && !Game.shimmerTypes['reindeer']._seasonalReindeerHooked) {
                if (!Game.shimmerTypes['reindeer']._jneOriginalReindeerPop) Game.shimmerTypes['reindeer']._jneOriginalReindeerPop = originalReindeerPop;
                Game.shimmerTypes['reindeer'].popFunc = function(me) {
                    Game.shimmerTypes['reindeer']._jneOriginalReindeerPop.call(this, me);

                    var season = Game.season;
                    var seasonIndex = getSeasonIndex(season);
                    if (seasonIndex !== -1) {
                        var chars = seasonalReindeerData.split('');
                        // Pad with zeros if string is shorter than expected
                        while (chars.length <= seasonIndex) {
                            chars.push('0');
                        }
                        chars[seasonIndex] = '1';
                        seasonalReindeerData = chars.join('');
                    }
                };
                Game.shimmerTypes['reindeer']._seasonalReindeerHooked = true;
            }
        }

        // Garden harvest all hook for duketater achievement
        function hookGardenHarvestAll() {
            if (Game.Objects['Farm'] && Game.Objects['Farm'].minigame) {
                var M = Game.Objects['Farm'].minigame;

                // Hook into the harvest all function if not already hooked
                if (M.harvestAll && typeof M.harvestAll === 'function' && !M.harvestAll._jneDuketaterHooked) {
                    if (!M._jneOriginalHarvestAll) M._jneOriginalHarvestAll = M.harvestAll;
                    M.harvestAll = function() {
                        var M = Game.Objects['Farm'].minigame;
                        // Check for duketater plants BEFORE harvesting them
                        var duketaterCount = 0;

                        if (M.plot && M.plantsById) {
                            // Count mature duketaters before harvesting
                            for (var y = 0; y < M.plot.length; y++) {
                                for (var x = 0; x < M.plot[y].length; x++) {
                                    var plotData = M.plot[y][x];
                                    if (plotData && plotData[0] > 0) {
                                        var plantId = plotData[0] - 1; // Plant IDs are 1-indexed
                                        var plant = M.plantsById[plantId];
                                        var plantAge = plotData[1];

                                        if (plant && plant.name.toLowerCase() === 'duketater' && plantAge >= plant.mature) {
                                            duketaterCount++;
                                        }
                                    }
                                }
                            }
                        }

                        // Now call the original function to harvest the plants
                        var result = M._jneOriginalHarvestAll.apply(this, arguments);

                        if (duketaterCount >= 12) {
                            var achievementName = 'Duketater Salad';
                            if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                                markAchievementWon(achievementName);
                            }
                        }

                        return result;
                    };
                    M.harvestAll._jneDuketaterHooked = true;
                }
            }
        }

        // Try to hook immediately if garden is already available
        hookGardenHarvestAll();

        // Also try to hook when the game loads (in case garden loads later)
        registerHook('check', function() {
            var _M = Game.Objects['Farm'] && Game.Objects['Farm'].minigame;
            if (_M && _M.harvestAll && _M.plot && _M.plantsById && !_M.harvestAll._jneDuketaterHooked) {
                hookGardenHarvestAll();
            }
        }, 'Check if garden is ready for harvest all hook');

        // Golden cookie frequency modification - using eval cause Cursed asked so nicely.
        registerHook('check', function() {
            if (Game.shimmerTypes['golden'].getTimeMod && !Game.shimmerTypes['golden']._goldenCookieHooked) {
                try {
                    var originalFunctionStr = Game.shimmerTypes['golden'].getTimeMod.toString();

                    const injection =
                        "//JUST NATURAL EXPANSION MODIFICATIONS FOLLOW\n" +
                        "if(Game.ascensionMode==104){m/=4;}\n" +
                        "if(Game.Has('Order of the Golden Crumb')){m*=0.95;}\n" +
                        "if(Game.Has('Order of the Impossible Batch')){m*=0.95;}\n" +
                        "if(Game.Has('Order of the Eternal Cookie')){m*=0.95;}\n" +
                        "if(Game.hasBuff('positive feedback loop')){m*=0.9;}\n" +
                        "//Selfishness god spawn rate increases\n" +
                        "if(!Game.OnAscend && Game.AscendTimer === 0 && Game.hasGod && Game.Objects['Temple'] && Game.Objects['Temple'].minigame && Game.Objects['Temple'].minigame.gods && Game.Objects['Temple'].minigame.gods['selfishness']){\n" +
                        "    var level = Game.hasGod('selfishness');\n" +
                        "    if(level === 1){m*=0.5;}\n" +      // twice as often = half the time
                        "    else if(level === 2){m*=0.667;}\n" + // 50% more often = 2/3 the time
                        "    else if(level === 3){m*=0.8;}\n" +   // 25% more often = 4/5 the time
                        "}\n" +
                        "//END JUST NATURAL EXPANSION MODIFICATIONS\n";

                    var modifiedFunctionStr = originalFunctionStr.replace(/function[^{]*{/, function(match) {
                        return match + '\n' + injection;
                    });

                    Game.shimmerTypes['golden'].getTimeMod = (0, eval)('(' + modifiedFunctionStr + ')');
                    Game.shimmerTypes['golden']._goldenCookieHooked = true;
                } catch (error) {
                    console.error('JNE: Error injecting getTimeMod modifications:', error);
                }
            }

        }, 'Hook into golden cookie frequency system');


        registerHook('logic', function() {
            if (Game.gainBuff && !Game._gainBuffHooked) {
                if (!Game._jneOriginalGainBuff) Game._jneOriginalGainBuff = Game.gainBuff;
                Game.gainBuff = function(type, time, arg1, arg2, arg3) {
                    if (type === 'click frenzy' || type === 'frenzy' || type === 'blood frenzy') {

                        if (Game.Has('Order of the Enchanted Whisk') &&
                            !(Game.JNE && Game.JNE._isRestoringData)) {
                            arg1 = Math.ceil(arg1 * 1.05);
                        }
                    }
                    return Game._jneOriginalGainBuff.call(this, type, time, arg1, arg2, arg3);
                };
                Game._gainBuffHooked = true;
            }
        }, 'Hook into Game.gainBuff for frenzy buff modifications');

        // save hook to exclude mod upgrades from permanent slots
        setupPermanentSlotSaveHook();

        // Wrinkler tracking - detect when wrinklers are popped
        registerHook('logic', function() {
            // Track ALL wrinkler pops and shiny wrinkler achievements
            if (Game.wrinklers) {
                for (var i in Game.wrinklers) {
                    var me = Game.wrinklers[i];
                    var prevState = modTracking.previousWrinklerStates[i];

                    if (prevState && prevState.phase > 0 && me.phase == 0) {
                        sessionDeltas.wrinklersPopped++;

                        // Track shiny wrinkler pops specifically
                        if (me && me.type == 1) {
                            modTracking.shinyWrinklersPopped++;
                            lifetimeData.shinyWrinklersPopped++;

                        }
                        if (me && me.type == 2) lifetimeData.clicklersPopped++;

                        // Check for golden wrinkler achievement
                        // Use the previous state's sucked value since the current state is already popped
                        var wrinklerValue = (modTracking.previousWrinklerStates[i] && modTracking.previousWrinklerStates[i].sucked) || 0;
                        // Use the higher of current CPS and raw CPS to be conservative
                        var currentCPS = Math.max(Game.cookiesPs || 0, Game.cookiesPsRaw || 0);

            // Check for bank doubling achievement
            if (modTracking.previousWrinklerStates[i] && modTracking.previousWrinklerStates[i].bankBeforePop) {
                var bankBeforePop = modTracking.previousWrinklerStates[i].bankBeforePop;
                var bankAfterPop = Game.cookies || 0;

                // Check if bank sextupled (new bank >= 6 * old bank)
                if (bankAfterPop >= bankBeforePop * 6 && bankBeforePop > 0) {
                    modTracking.bankSextupledByWrinkler = true;

                    // Award achievement if not already won
                    if (Game.Achievements['Wrinkler Windfall'] && !Game.Achievements['Wrinkler Windfall'].won) {
                        markAchievementWon('Wrinkler Windfall');
                    }
                }
            }

                        // Calculate 6.66 years of CPS
                        var sixPointSixSixYearsOfCPS = 0;
                        if (currentCPS > 0) {
                            try {
                                // Use the threshold value directly (210000000 seconds = 6.66 years)
                                var thresholdValue = 210000000;

                                // log approach for huge numbers to avoid overflow
                                if (currentCPS > 1e50) {
                                    // Convert to scientific notation and add the threshold
                                    var cpsExponent = Math.floor(Math.log10(currentCPS));
                                    var cpsMantissa = currentCPS / Math.pow(10, cpsExponent);

                                    // Add the threshold (210000000 seconds = 6.66 years)
                                    var thresholdExponent = Math.floor(Math.log10(thresholdValue));
                                    var totalExponent = cpsExponent + thresholdExponent;

                                    // Check if the result would be too large for JavaScript
                                    if (totalExponent > 300) {
                                        //not my problem anymore

                                    } else {
                                        // Calculate the result
                                        sixPointSixSixYearsOfCPS = cpsMantissa * Math.pow(10, totalExponent);

                                    }
                                } else {
                                    // Normal calculation for smaller numbers
                                    sixPointSixSixYearsOfCPS = currentCPS * thresholdValue;

                                }
                            } catch (e) {

                                // Fallback: use a reasonable approximation
                                sixPointSixSixYearsOfCPS = currentCPS * 10; // 6.66 years ≈ 10x current CPS
                            }
                        }

                        // Award achievement if wrinkler was worth 6.66 years of CPS
                        if (wrinklerValue >= sixPointSixSixYearsOfCPS && currentCPS > 0) {
                            if (Game.Achievements['Golden wrinkler'] && !Game.Achievements['Golden wrinkler'].won) {
                                markAchievementWon('Golden wrinkler');
                            }
                        }
                    }

                    if (me) {
                        modTracking.previousWrinklerStates[i] = {
                            phase: me.phase,
                            sucked: me.sucked,
                            bankBeforePop: me.phase > 0 ? (Game.cookies || 0) : undefined // Store bank value when wrinkler is active
                        };
                    }
                }
            }
        }, 'Track wrinkler pops and achievements');

        registerHook('logic', function() {
            // Check Frenzy frenzy achievement (all three frenzy buffs active)
            if (Game.Achievements['Frenzy frenzy'] && !Game.Achievements['Frenzy frenzy'].won) {
                if (Game.hasBuff('Click frenzy') && Game.hasBuff('Frenzy') && Game.hasBuff('Elder frenzy')) {
                    markAchievementWon('Frenzy frenzy');
                }
            }

            // Check Double Dragon Clicker achievement (Dragonflight + Click frenzy)
            if (Game.Achievements['Double Dragon Clicker'] && !Game.Achievements['Double Dragon Clicker'].won) {
                if (Game.hasBuff('Dragonflight') && Game.hasBuff('Click frenzy')) {
                    markAchievementWon('Double Dragon Clicker');
                }
            }

            // Check Hogwarts Graduate achievement (3 positive spell effects)
            if (Game.Achievements['Hogwarts Graduate'] && !Game.Achievements['Hogwarts Graduate'].won) {
                var positiveSpells = 0;
                if (Game.hasBuff('Haggler\'s luck')) positiveSpells++;
                if (Game.hasBuff('Magic adept')) positiveSpells++;
                if (Game.hasBuff('Crafty pixies')) positiveSpells++;

                if (positiveSpells >= 3) {
                    markAchievementWon('Hogwarts Graduate');
                }
            }

            // Check Hogwarts Dropout achievement (3 negative spell effects)
            if (Game.Achievements['Hogwarts Dropout'] && !Game.Achievements['Hogwarts Dropout'].won) {
                var negativeSpells = 0;
                if (Game.hasBuff('Haggler\'s misery')) negativeSpells++;
                if (Game.hasBuff('Magic inept')) negativeSpells++;
                if (Game.hasBuff('Nasty goblins')) negativeSpells++;
                if (Game.hasBuff('Devastation')) negativeSpells++;

                if (negativeSpells >= 3) {
                    markAchievementWon('Hogwarts Dropout');
                }
            }

            // Check Frenzy Marathon achievement (frenzy buff with 10+ minute total duration)
            if (Game.Achievements['Frenzy Marathon'] && !Game.Achievements['Frenzy Marathon'].won) {
                var frenzyActive = false;
                for (var buffName in Game.buffs) {
                    var buff = Game.buffs[buffName];
                    if (buff && buff.name === 'Frenzy' && buff.time > 0) {
                        frenzyActive = true;
                        break;
                    }
                }

                // Count game time, not wall-clock: an idle tab can run logic late or in bursts
                if (typeof modTracking.frenzySecs !== 'number') modTracking.frenzySecs = 0;
                delete modTracking.frenzyStartTime;

                if (frenzyActive) {
                    modTracking.frenzySecs += 1 / Game.fps;
                } else {
                    modTracking.frenzySecs = 0;
                }

                if (modTracking.frenzySecs >= 600) { // 10 minutes
                    markAchievementWon('Frenzy Marathon');
                }
            }

            // Check Spell Slinger achievement (10 spells within 10 seconds)
            if (Game.Achievements['Spell Slinger'] && !Game.Achievements['Spell Slinger'].won) {
                // Game ticks, not wall-clock: an idle tab can't age casts out or pile them up
                var tenSecondsAgo = Game.T - 10 * Game.fps;

                // Keep only casts in the last 10 game seconds (drops stale ones from before a reset)
                modTracking.spellCastTimes = modTracking.spellCastTimes.filter(function(tick) {
                    return tick > tenSecondsAgo && tick <= Game.T;
                });

                // Check if we have 10 or more spells in the 10-second window
                if (modTracking.spellCastTimes.length >= 10) {
                    markAchievementWon('Spell Slinger');
                }
            }

            // combo achievements
            var currentBuffs = Object.keys(Game.buffs).length;
            var buffAchievements = [
                { name: 'Trifecta Combo', threshold: 3 },
                { name: 'Combo Initiate', threshold: 6 },
                { name: 'Combo God', threshold: 9 },
                { name: 'Combo Hacker', threshold: 12 },
                { name: 'Up Up Down Down, Shame Shame', threshold: 15 }
            ];
            for (var i = 0; i < buffAchievements.length; i++) {
                var ach = buffAchievements[i];
                if (Game.Achievements[ach.name] && !Game.Achievements[ach.name].won && currentBuffs >= ach.threshold) {
                    markAchievementWon(ach.name);
                }
            }
        }, 'Check buff achievements in real-time');

        // Hook into Grimoire spell casting to track Spell Slinger and rechecks on logic hook
        registerHook('logic', function() {
            var GM = Game.Objects['Wizard tower'] && Game.Objects['Wizard tower'].minigame;

            if (!GM || !GM.castSpell || (GM._jneSpellSlinger && GM._jneSlingerInit === GM.init)) return;
            GM._jneSpellSlinger = true;
            GM._jneSlingerInit = GM.init;
            var original = GM.castSpell; // closure, not a shared property, so other wrappers can't loop back
            GM.castSpell = function(spell, obj) {
                var hand = !!(spell && GM.spells && spell === GM.spells['hand of fate']);
                var shimmersBefore = Game.shimmers.length;
                var result = original.call(this, spell, obj);

                // true means cast (win/backfire). false means nothing was cast
                if (result === true) {
                    for (var si = shimmersBefore; si < Game.shimmers.length; si++) {
                        if (Game.shimmers[si].type === 'golden') Game.shimmers[si]._jneMagic = true;
                    }
                    modTracking.spellCastTimes.push(Game.T);
                    if (hand && Game.Has(SHADOW_DEEP_UPGRADE)) recordShadowDeepHandCast();
                }

                return result;
            };
        }, 'Wrap Grimoire castSpell for Spell Slinger');

        // every wrinkler pop also bumps the total, so plain wrinklers are the total minus the clickler and shiny pops
        var shadowDeepSources = [
            getLifetimeWrathCookies,
            function() { return Game.goldenClicks || 0; },
            getLifetimeReindeer, getLifetimeTurkeys, getLifetimeLanterns, getLifetimeCookieFish, getReagentsCollected,
            function() { return getLifetimeWrinklers() - getLifetimeClicklers() - getLifetimeShinyWrinklers(); },
            getLifetimeClicklers, getLifetimeShinyWrinklers,
            function() { return Math.max(0, Game.lumpsTotal || 0); }
        ];
        registerHook('logic', function() {
            var st = shadowDeepTrack;
            syncShadowDeepClock();
            if (!Game.Has(SHADOW_DEEP_UPGRADE)) {
                if (st.last) { st.last = null; st.stamped = []; }
                return;
            }
            var T = Game.T;
            var loading = !!(Game.JNE && Game.JNE.isLoadingFromSave);

            if (!shadowDeepWon('Bring me everything')) {
                var sources = shadowDeepSources, n = sources.length, i;
                if (!st.last) {
                    st.last = [];
                    for (i = 0; i < n; i++) st.last[i] = sources[i]();
                } else {
                    for (i = 0; i < n; i++) {
                        var now = sources[i]();
                        if (!loading && now > st.last[i]) st.stamped[i] = T;
                        st.last[i] = now;
                    }
                    var lo = T - 11 * Game.fps, all = !loading;
                    for (i = 0; all && i < n; i++) all = st.stamped[i] > lo;
                    if (all) awardShadowDeepAchievement('Bring me everything');
                }
            }

            if (!shadowDeepWon('Golden worms') && Game.wrinklers) {
                var shiny = 0;
                for (var w = 0; w < Game.wrinklers.length; w++) {
                    var wr = Game.wrinklers[w];
                    if (wr && wr.phase > 0 && wr.type == 1) shiny++;
                }
                if (shiny >= 14) awardShadowDeepAchievement('Golden worms');
            }
        }, 'Into the shadowy deep');

        function grimoireRegenTerms(M) {
            var balm = 1;
            if (Game.hasBuff && Game.hasBuff('Balm of Merlin')) balm = 2;
            else if (Game.hasBuff && Game.hasBuff('Balm of Merlin (misbrewed)')) balm = 0.5;
            var acc = accomplishmintActive ? 10 : 1;
            var mult = balm * (Game.Has('Unlimited free refills') ? 1.05 : 1) * acc;
            var flat = Game.Has('Wizardly accomplishments') ? (Math.min(M.parent.level, 20) * 0.001) / Game.fps * acc : 0;
            return { mult: mult, flat: flat };
        }

        function grimoireRefillSeconds(M) {
            var t = grimoireRegenTerms(M), cap = M.magicM, K = Math.max(cap, 100), m = M.magic, ticks = 0;
            var rate = function(x) { return Math.max(0.002, Math.pow(x / K, 0.5)) * 0.002 * t.mult + t.flat; };
            while (m < cap && ticks < 1e7) {
                var h = 10, mid = m + rate(m) * h / 2;
                m = m + rate(mid) * h;
                ticks += h;
            }
            return ticks / Game.fps;
        }
        Game.JNE.grimoireRefillSeconds = function() {
            var M = Game.Objects['Wizard tower'] && Game.Objects['Wizard tower'].minigame;
            return M && M.magicM !== undefined ? grimoireRefillSeconds(M) : null;
        };

        // Centralized grimoire mana regen hook
        function hookCentralGrimoireRegen() {
            var tower = Game.Objects['Wizard tower'];
            var M = tower && tower.minigame;
            if (!M) return;

            var logicAlready = M.logic && M.logic._jneCentralGrimoireRegen;
            var drawAlready = M.draw && M.draw._jneCentralGrimoireRegen;
            if (logicAlready && drawAlready) return;

            var originalLogic = M.logic;
            M.logic = function() {
                var M = Game.Objects['Wizard tower'].minigame;
                if (!M) return;
                var magicBefore = M.magic;
                if (typeof originalLogic === 'function') originalLogic.apply(this, arguments);
                else return;
                if (!M.magicPS) return;

                var terms = grimoireRegenTerms(M);
                var finalRate = M.magicPS * terms.mult + terms.flat;
                M.magicPS = finalRate;
                M.magic = Math.min(magicBefore + finalRate, M.magicM);

                if (Game.T % 5 === 0) {
                    for (var i in M.spells) {
                        var me = M.spells[i];
                        var cost = M.getSpellCost(me);
                        if (typeof l === 'function' && l('grimoirePrice' + me.id)) l('grimoirePrice' + me.id).innerHTML = Beautify(cost);
                        if (typeof l === 'function' && l('grimoireSpell' + me.id)) l('grimoireSpell' + me.id).className = (M.magic < cost ? 'grimoireSpell titleFont' : 'grimoireSpell titleFont ready');
                    }
                }
            };
            M.logic._jneCentralGrimoireRegen = true;

            var originalDraw = M.draw;
            M.draw = function() {
                var M = Game.Objects['Wizard tower'].minigame;
                if (!M) return;
                if (typeof originalDraw === 'function') originalDraw.apply(this, arguments);
                else return;
                if (Game.drawT % 5 === 0 && M.magicBarTextL) {
                    var hasWizardly = Game.Has('Wizardly accomplishments');
                    var decimals = hasWizardly ? 3 : 2;
                    M.magicBarTextL.innerHTML = Math.min(Math.floor(M.magicM), Beautify(M.magic)) + '/' + Beautify(Math.floor(M.magicM)) + (M.magic < M.magicM ? (' (' + loc("+%1/s", Beautify((M.magicPS || 0) * Game.fps, decimals)) + ')') : '');
                }
            };
            M.draw._jneCentralGrimoireRegen = true;
        }
        registerHook('logic', hookCentralGrimoireRegen, 'Central grimoire regen hook');
        registerHook('logic', hookCouponMinigames, 'Thanksgiving coupon minigame hooks');


        if (Game.ClickCookie && !Game.ClickCookie._jneClickCookieHooked) {
            if (!Game._jneOriginalClickCookie) Game._jneOriginalClickCookie = Game.ClickCookie;
            Game.ClickCookie = function(e, amount) {
                var result = Game._jneOriginalClickCookie.call(this, e, amount);
                if (Game.Achievements['Click of the Titans'] && !Game.Achievements['Click of the Titans'].won) {
                    var clickAmount = amount || Game.computedMouseCps;
                    var currentRawCPS = Game.cookiesPsRaw || 0;
                    var oneYearOfRawCPS = currentRawCPS * 31536000;
                    if (clickAmount >= oneYearOfRawCPS && currentRawCPS > 0) {
                        markAchievementWon('Click of the Titans');
                    }
                }
                return result;
            };
            Game.ClickCookie._jneClickCookieHooked = true;
        }
        // Temple swap tracking
        registerHook('check', function() {
            if (Game.Objects['Temple'] && Game.Objects['Temple'].minigame) {
                var M = Game.Objects['Temple'].minigame;
                var currentSwaps = M.swaps || 0;
                if (modTracking.previousTempleSwaps > currentSwaps) {
                    var swapsUsed = modTracking.previousTempleSwaps - currentSwaps;
                    modTracking.templeSwapsTotal += swapsUsed;

                }
                modTracking.previousTempleSwaps = currentSwaps;
            }
        }, 'Track temple swap usage');

        // Soil change tracking
        registerHook('check', function() {
            if (Game.Objects['Farm'] && Game.Objects['Farm'].minigame) {
                var M = Game.Objects['Farm'].minigame;
                var currentSoilType = M.soil || 0;
                if (modTracking.previousSoilType !== null && modTracking.previousSoilType !== currentSoilType) {
                    modTracking.soilChangesTotal++;

                }
                modTracking.previousSoilType = currentSoilType;
            }
        }, 'Track garden soil type changes');
        // Golden cookie effect modification + wrath/achievement tracking
        injectGoldenPopFunc();
        watchGoldenChainPops();
        watchReindeerPops();
        injectGoldenInitFunc();

        if (Game.Upgrades && Game.Upgrades['Elder Covenant']) {
            if (!Game.Upgrades['Elder Covenant']._jneOriginalBuy) Game.Upgrades['Elder Covenant']._jneOriginalBuy = Game.Upgrades['Elder Covenant'].buy;
            Game.Upgrades['Elder Covenant'].buy = function() {
                Game.Upgrades['Elder Covenant']._jneOriginalBuy.call(this);
                lifetimeData.elderCovenantToggles++;
            };
        }

        if (Game.Objects['Farm'] && Game.Objects['Farm'].minigame) {
            if (!Game.Objects['Farm'].minigame._jneOriginalConvert) Game.Objects['Farm'].minigame._jneOriginalConvert = Game.Objects['Farm'].minigame.convert;
            Game.Objects['Farm'].minigame.convert = function() {
                Game.Objects['Farm'].minigame._jneOriginalConvert.call(this);
                lifetimeData.lastGardenSacrificeTime = Date.now();
                setTimeout(function() {
                    checkModAchievements();
                }, 0);
            };
        }

        // Upgrade unlock conditions
        registerHook('check', checkUpgradeUnlockConditions, 'Check mod upgrade unlock conditions');

        // Upgrade checking
        registerHook('check', checkUpgrades, 'Check mod upgrade states');

        // Achievement checking
        registerHook('check', checkModAchievements, 'Check mod achievement conditions');

        // Lifetime tracking hooks
        wrapInto(reincarnateOrig, Game, 'Reincarnate', function(orig) {
            return function(bypass) {
                if (bypass) foldRunCounters();
                // the minigame resets below wipe potions and clone cooldowns, so capture the pre-run state first
                if (bypass && !accomplishmintActive && !puzzleModeActive && Game.nextAscensionMode === ACCOMPLISHMINT_ID) accomplishmintPreRun = capturePreRunMinigames();
                // vanilla and minigame resets run before the reset hook, so they must see the real perks, not the ones granted for the run
                if (bypass && accomplishmintActive) restoreRealPrestigeUpgrades();
                // leaving the run: put the pre-run potions back before vanilla resets, so the normal ascension roll applies to them
                if (bypass && accomplishmintActive && Game.nextAscensionMode !== ACCOMPLISHMINT_ID) {
                    restorePreRunMinigames(accomplishmintSnapshot && accomplishmintSnapshot.minigames, 'potions');
                    accomplishmintPotionsRestored = true;
                }
                if (bypass && !puzzleModeActive && !accomplishmintActive) {
                    var bank = Game.Objects['Bank'] && Game.Objects['Bank'].minigame;
                    lifetimeData.stockMarketAssets = (lifetimeData.stockMarketAssets || 0) + (bank ? bank.profit || 0 : 0);
                    if (Game.toSave !== undefined) Game.toSave = 1;
                }
                return orig.apply(this, arguments);
            };
        });
        registerHook('reincarnate', handleReincarnate, 'Log reincarnate event');
        registerHook('reset', handleReset, 'Clear data on full reset');

        // God usage tracking hook
        registerHook('check', trackGodUsage, 'Track pantheon god usage time');

        // Kitten injection system - inject custom kitten multiplier code into Game.CalculateGains
        const findAndHookKittenCalculation = function() {
            try {
                let originalCalculateGains = Game.CalculateGains;
                if (!originalCalculateGains) {
                    console.warn('Game.CalculateGains not available for kitten injection');
                    return;
                }

                let originalFunctionStr = originalCalculateGains.toString();

                if (originalFunctionStr.includes('JUST NATURAL EXPANSION MODIFICATIONS')) {
                    return;
                }

                // Look for kitten-related patterns in the minified code
                if (originalFunctionStr.includes('kittens')) {
                    const patterns = [
                        /Game\.cookiesMultByType\['kittens'\]=catMult/,
                        /Game\.cookiesMultByType\.kittens=catMult/,
                        /cookiesMultByType\['kittens'\]=catMult/,
                        /cookiesMultByType\.kittens=catMult/,
                        /kittens.*=.*catMult/,
                        /catMult.*kittens/
                    ];

                    let foundPattern = null;
                    for (let pattern of patterns) {
                        if (pattern.test(originalFunctionStr)) {
                            foundPattern = pattern;
                            break;
                        }
                    }

                    if (foundPattern) {
                        // 0.005 = ~15.8% per kitten
                        const kittenMultLines = kittenUpgradeNames.map(function(name) {
                            return "if(Game.Has('" + name + "')){catMult*=(1+Game.milkProgress*0.005*milkMult);}\n";
                        }).join('');
                        const injection = "//JUST NATURAL EXPANSION MODIFICATIONS FOLLOW\n" +
                                         kittenMultLines +
                                         "//END JUST NATURAL EXPANSION MODIFICATIONS\n";

                        let modifiedFunctionStr = originalFunctionStr.replace(
                            foundPattern,
                            injection + "\n" + originalFunctionStr.match(foundPattern)[0]
                        );

                        Game.CalculateGains = (0, eval)('(' + modifiedFunctionStr + ')');
                    }
                }
            } catch (error) {
                console.error('Error injecting custom kitten multiplier code:', error);
            }
        };

        // Global flag to prevent re-injection (stored outside Game.CalculateGains)
        var kittenCodeInjected = false;

        // Register the kitten injection hook
        registerHook('logic', function() {
            // Only inject once when the game is ready
            if (Game.CalculateGains && !kittenCodeInjected) {
                findAndHookKittenCalculation();
                kittenCodeInjected = true;
                Game.CalculateGains._kittenInjected = true;
            }
        }, 'Inject custom kitten multiplier code');

        // Research speed boost for Bearer of the Cookie Sigil achievement
        if (Game.SetResearch && !Game.SetResearch._modded) {
            if (!Game._jneOriginalSetResearch) Game._jneOriginalSetResearch = Game.SetResearch;
            Game.SetResearch = function(what, time) {
                Game._jneOriginalSetResearch.call(this, what, time);
                if (Game.Achievements['Bearer of the Cookie Sigil'] && Game.Achievements['Bearer of the Cookie Sigil'].won) {
                    Game.researchT = Math.ceil(Game.researchT * 0.75);
                }
            };
            Game.SetResearch._modded = true;
        }

        // Random drop rate boost
        if (Game.dropRateMult && !Game.dropRateMult._modded) {
            if (!Game._jneOriginalDropRateMult) Game._jneOriginalDropRateMult = Game.dropRateMult;
            Game.dropRateMult = function() {
                var mult = Game._jneOriginalDropRateMult.call(this);
                if (Game.Achievements['Bearer of the Cookie Sigil'] && Game.Achievements['Bearer of the Cookie Sigil'].won) {
                    mult *= 1.1;
                }
                if (Game.Achievements['Order of the eternal cookie'] && Game.Achievements['Order of the eternal cookie'].won) {
                    mult *= 1.1;
                }
                return mult;
            };
            Game.dropRateMult._modded = true;
        }

        // zodiac eff modifiers for LNY season
        setupZodiacEffModifiers();
        // Lump discrepancy patch
        applyLumpDiscrepancyPatch();

    }

    // Lists of mod upgrade names by category for easy removal/addition
    var kittenUpgradeNames = window.JNEData ? window.JNEData.kittenUpgradeNames : [];
    var modKittenUpgradeNameSet = {};
    kittenUpgradeNames.forEach(function(name) { modKittenUpgradeNameSet[name] = true; });
    var heavenlyBoxUpgradeNames = window.JNEData ? window.JNEData.boxUpgradeNames : [];
    var heavenlyGardenUpgradeNames = ['Sparkling sugar cane', 'Krazy kudzu', 'Magic mushroom'];

    // Generate combined mod upgrade names array on the fly
    function getModUpgradeNames() {
        var nameSet = {};
        var names = [];

        function addName(name) {
            if (name && !nameSet[name]) {
                nameSet[name] = true;
                names.push(name);
            }
        }

        if (upgradeData && typeof upgradeData === 'object') {
            ['generic', 'cookie', 'building', 'kitten'].forEach(function(category) {
                if (Array.isArray(upgradeData[category])) {
                    upgradeData[category].forEach(function(upgradeInfo) {
                        if (upgradeInfo && upgradeInfo.name) {
                            addName(upgradeInfo.name);
                        }
                    });
                }
            });
        }

        // Conditionally add heavenly generated cookie/garden upgrades when enabled
        if (modSettings.enableHeavenlyUpgrades) {
            heavenlyBoxUpgradeNames.forEach(addName);
            heavenlyGardenUpgradeNames.forEach(addName);
        }

        if (modSettings.enableExtraSeasons) COUPONS.forEach(function(c) { addName(c[0]); });

        return names;
    }

    function getKittenOwnershipCounts() {
        var counts = {
            vanillaOwned: 0,
            vanillaTotal: 0,
            modOwned: 0,
            modTotal: kittenUpgradeNames.length || 0
        };

        var kittenPool = Game.UpgradesByPool['kitten'] || [];
        for (var i = 0; i < kittenPool.length; i++) {
            var kittenUpgrade = kittenPool[i];
            if (!kittenUpgrade || !kittenUpgrade.name) continue;

            var owned = Game.Has(kittenUpgrade.name);
            if (modKittenUpgradeNameSet[kittenUpgrade.name]) {
                counts.modTotal++;
                if (owned) counts.modOwned++;
            } else {
                counts.vanillaTotal++;
                if (owned) counts.vanillaOwned++;
            }
        }

        return counts;
    }

    // List of all mod achievement names for debug reset
    var modAchievementNames = [];

    // Into the shadowy deep: always shadow, outside the shadow toggle
    var SHADOW_DEEP_UPGRADE = 'Into the shadowy deep';
    var SHADOW_DEEP_NAMES = ['Bring me everything', 'It goes on and on my friend', 'Are we there yet?', 'Clone Clone Authentic Clone', 'Nonuple casting', 'Golden worms'];
    function isAlwaysShadowAchievement(name) {
        return name === 'Beyond the Leaderboard' || SHADOW_DEEP_NAMES.indexOf(name) !== -1;
    }
    var shadowDeepTrack = { last: null, stamped: [], handCasts: [], lastT: 0, chainPops: 0, pops: { golden: 0, wrath: 0, reindeer: 0 } };
    // Vanilla counters only count the spawn lead, but potion, spell, reward and sugar trade shimmers are not leads
    function countShadowDeepPop(me, kind) {
        if (!me || me._predictionMode) return;
        var pops = shadowDeepTrack.pops;
        if (kind === 'reindeer') { pops.reindeer++; return; }
        if (me.force === 'cookie storm drop' || (me.forceObj && me.forceObj.type === 'cookie storm drop')) return;
        pops.golden++;
        if (me.wrath) pops.wrath++;
    }
    // Wrappers must survive a toString() + global eval (Frozen Cookies and heavenly predictor do this),
    // so they only reach window globals, never closure variables.
    function watchReindeerPops() {
        var rd = Game.shimmerTypes && Game.shimmerTypes['reindeer'];
        if (!rd || !rd.popFunc || rd.popFunc._jneSdWatch) return;
        var inner = rd.popFunc;
        window.JNE_sdInner = window.JNE_sdInner || {};
        if (!window.JNE_sdInner.reindeer) window.JNE_sdInner.reindeer = inner; // first install only: a later copy would loop
        window.JNE_sdCountPop = countShadowDeepPop;
        var watched = function(me) {
            var result = window.JNE_sdInner.reindeer.apply(this, arguments);
            window.JNE_sdCountPop(me, 'reindeer');
            return result;
        };
        watched._jneSdWatch = true;
        watched._inner = inner;
        rd.popFunc = watched;
    }
    function getReagentsCollected() {
        return (typeof PotionsM !== 'undefined' && PotionsM && PotionsM.reagentsCollected) ? PotionsM.reagentsCollected() : 0;
    }
    function goldenChainStep(self, me, args) {
        var st = shadowDeepTrack, chainBefore = self.chain;
        var result = window.JNE_sdInner.golden.apply(self, args);
        countShadowDeepPop(me, 'golden');
        if (!Game.Has(SHADOW_DEEP_UPGRADE)) { st.chainPops = 0; return result; }
        if (self.last === 'chain cookie') {
            st.chainPops = chainBefore === 0 ? 1 : st.chainPops + 1;
            if (st.chainPops >= 66) awardShadowDeepAchievement('It goes on and on my friend');
        }
        return result;
    }
    function watchGoldenChainPops() {
        var gold = Game.shimmerTypes && Game.shimmerTypes['golden'];
        if (!gold || !gold.popFunc || gold.popFunc._jneChainWatch) return;
        var inner = gold.popFunc;
        window.JNE_sdInner = window.JNE_sdInner || {};
        if (!window.JNE_sdInner.golden) window.JNE_sdInner.golden = inner; // first install only: a later copy would loop
        window.JNE_sdGoldenStep = goldenChainStep;
        var watched = function(me) {
            if (me && me._predictionMode) return window.JNE_sdInner.golden.apply(this, arguments);
            return window.JNE_sdGoldenStep(this, me, arguments);
        };
        watched._jneChainWatch = true;
        watched._inner = inner; // read by tools/test_jne_orchestration.js
        gold.popFunc = watched;
    }
    function awardShadowDeepAchievement(name) {
        if (Game.Has(SHADOW_DEEP_UPGRADE)) markAchievementWon(name);
    }
    function shadowDeepWon(name) {
        return !!(Game.Achievements[name] && Game.Achievements[name].won);
    }
    function syncShadowDeepClock() {
        var st = shadowDeepTrack, T = Game.T;
        if (T < st.lastT) {
            st.handCasts = []; st.stamped = []; st.last = null;
        }
        st.lastT = T;
    }
    function recordShadowDeepHandCast() {
        syncShadowDeepClock();
        var T = Game.T, st = shadowDeepTrack;
        st.handCasts = st.handCasts.filter(function(t) { return t > T - 15 * Game.fps; });
        st.handCasts.push(T);
        if (st.handCasts.length >= 4 && !shadowDeepWon('Nonuple casting')) {
            var left = st.handCasts.map(function(t) { return ((t + 15 * Game.fps - T) / Game.fps).toFixed(1) + 's'; });
            console.log('[Nonuple] ' + st.handCasts.length + '/9 Force the Hand of Fate casts in window, time left: ' + left.join(', '));
        }
        if (st.handCasts.length >= 9) awardShadowDeepAchievement('Nonuple casting');
    }

    function processIcon(icon) {
        if (!icon) {
            console.warn('processIcon received null icon, using default');
            return [0, 0, getSpriteSheet('main')];
        }
        if (Array.isArray(icon) && icon.length === 3) {
            var spriteSheet = icon[2];
            // Only convert if it's a simple name (not a full URL)
            if (typeof spriteSheet === 'string') return [icon[0], icon[1], resolveSheet(spriteSheet)];
        } else if (Array.isArray(icon) && icon.length === 2) {
            // Convert [x, y] to [x, y, sheet]
            return [icon[0], icon[1], getSpriteSheet('main')];
        }
        return icon;
    }

    var lunarZodiac = [
        {animal: 'Rat',     effect: 'Random Drops are 15% more common'},
        {animal: 'Ox',      effect: 'Buildings and Upgrades are 5% cheaper'},
        {animal: 'Tiger',   effect: 'Clicking is 10% more powerful'},
        {animal: 'Rabbit',  effect: 'Kittens are 1% more effective'},
        {animal: 'Dragon',  effect: 'Golden Cookies have a small chance to award a Dragon Flight'},
        {animal: 'Snake',   effect: 'Wrinklers\' appetite is 5% greater'},
        {animal: 'Horse',   effect: 'Golden Cookies have a small chance to award a Dragon Harvest'},
        {animal: 'Sheep',   effect: 'Lanterns move 50% slower'},
        {animal: 'Monkey',  effect: 'Lanterns move 20% slower, are 20% more valuable, and appear 20% more often'},
        {animal: 'Rooster', effect: 'Lanterns are 50% more valuable'},
        {animal: 'Dog',     effect: 'Lanterns appear 50% more often'},
        {animal: 'Pig',     effect: 'Golden Cookies appear 7% more often'}
    ];

    function getLunarZodiacYear() {
        Math.seedrandom(Game.seed + '/lunarnewyear/' + Game.seasonUses);
        var index = Math.floor(Math.random() * lunarZodiac.length);
        Math.seedrandom();
        return lunarZodiac[index];
    }

    // Locked when the season starts and saved
    function getCurrentLunarZodiac() {
        if (Game.season !== 'lunarnewyear') return null;
        if (!Game.JNE.lunarZodiacLocked) Game.JNE.lunarZodiacLocked = getLunarZodiacYear();
        return Game.JNE.lunarZodiacLocked;
    }

    function getZodiacEffectMultiplier() {
        if (Game.hasGod) {
            var godLvl = Game.hasGod('seasons');
            if (godLvl == 1) return 1.03;
            if (godLvl == 2) return 1.06;
            if (godLvl == 3) return 1.10;
        }
        return 1.0;
    }
    if (!Game.JNE) Game.JNE = {};
    Game.JNE.getLunarZodiacYear = getLunarZodiacYear;
    Game.JNE.getCurrentLunarZodiac = getCurrentLunarZodiac;
    Game.JNE.getZodiacEffectMultiplier = getZodiacEffectMultiplier;
    Game.JNE.getZodiacVisitCount = getZodiacVisitCount;
    Game.JNE.getLifetimeReindeer = getLifetimeReindeer;
    Game.JNE.getLifetimeLanterns = getLifetimeLanterns;
    Game.JNE.getLifetimeTurkeys = getLifetimeTurkeys;
    Game.JNE.getLifetimeStockMarketAssets = getLifetimeStockMarketAssets;
    Game.JNE.getLifetimeShinyWrinklers = getLifetimeShinyWrinklers;
    Game.JNE.getLifetimeClicklers = getLifetimeClicklers;
    Game.JNE.getLifetimeWrathCookies = getLifetimeWrathCookies;
    Game.JNE.getLifetimeCookieClicks = getLifetimeCookieClicks;
    Game.JNE.getLifetimeWrinklers = getLifetimeWrinklers;
    Game.JNE.getLifetimePledges = getLifetimePledges;
    Game.JNE.getLifetimeCookieFish = getLifetimeCookieFish;
    Game.JNE.getLifetimeBingoJackpotWins = getLifetimeBingoJackpotWins;
    Game.JNE.getBuildingsSoldTotal = getBuildingsSoldTotal;

    function isLunarNewYearSeason() {
        var year = new Date().getFullYear();
        var day = Math.floor((new Date() - new Date(year, 0, 0)) / (1000 * 60 * 60 * 24));
        var lnyWindow = getLunarNewYearWindow(year);
        return day >= lnyWindow.start && day <= lnyWindow.end && !(day >= 41 && day <= 46);
    }

    function getLunarNewYearApprox(year) {
        // Metonic cycle: lunar phases repeat approximately every 19 years Accuracy is =/-3 days, sufficient for next 100 years, there is a drift every 219 years but we dont care cause i'll be dead
        var baseYear = 2024;
        var pattern = [10, 29, 17, 6, 26, 13, 3, 23, 11, 31, 19, 8, 28, 15, 4, 24, 12, 1, 21];

        var yearOffset = (year - baseYear) % 19;
        if (yearOffset < 0) yearOffset += 19;

        var offset = pattern[yearOffset];

        return new Date(year, 0, 21 + offset);
    }

    // LNY window, accounting for Valentine's overlap
    function getLunarNewYearWindow(year) {
        var lunarNewYear = getLunarNewYearApprox(year);
        var lunarNewYearDay = Math.floor((lunarNewYear - new Date(lunarNewYear.getFullYear(), 0, 0)) / (1000 * 60 * 60 * 24));
        var valentinesStart = 41;
        var valentinesEnd = 46;
        var lnyStart = lunarNewYearDay - 3;
        var lnyEnd = lunarNewYearDay + 3;
        var overlapStart = Math.max(lnyStart, valentinesStart);
        var overlapEnd = Math.min(lnyEnd, valentinesEnd);
        var overlapDays = Math.max(0, overlapEnd - overlapStart + 1);

        if (overlapDays > 0) {
            var daysBeforeOverlap = overlapStart - lnyStart;
            var daysAfterOverlap = lnyEnd - overlapEnd;
            if (daysBeforeOverlap > daysAfterOverlap) {
                lnyStart -= overlapDays;
            } else {
                lnyEnd += overlapDays;
            }
        }

        return { start: lnyStart, end: lnyEnd };
    }

    // Global initialization protection
    if (window.JustNaturalExpansionInitialized) {

        return;
    }
    window.JustNaturalExpansionInitialized = true;


    function createAchievement(name, desc, icon, order, requirement) {
        if (!Game || !Game.Achievements) {
            console.warn('Game not available for achievement creation');
            return null;
        }

        if (!name || !desc) {
            console.warn('Invalid achievement data:', { name: name, desc: desc });
            return null;
        }

        var finalIcon = icon;

        // fallback to blue finger icon if null
        if (!finalIcon) {
            finalIcon = [0, 0, getSpriteSheet('main')];
        }

        // JNE.icon already resolves custom-sheet icons, other arrays get resolved here
        if (Array.isArray(finalIcon) && finalIcon.length === 3) {
            var x = finalIcon[0];
            var y = finalIcon[1];
            var spriteSheet = finalIcon[2];

            // Check if this is a JNE.icon with the _jneSheetName marker (already-resolved custom sheet)
            var isJneIcon = finalIcon.hasOwnProperty('_jneSheetName');
            var sheetName = isJneIcon ? finalIcon._jneSheetName : null;

            if (isJneIcon && sheetName === 'custom') {
                // Already resolved by Game.JNE.icon - leave as-is
            } else {
                // resolve sprite sheet (string name or URL)
                finalIcon = [x, y, resolveSheet(spriteSheet)];
            }
        } else if (Array.isArray(finalIcon) && finalIcon.length === 2) {
            finalIcon = [finalIcon[0], finalIcon[1], getSpriteSheet('main')];
        } else {
            finalIcon = [0, 0, getSpriteSheet('main')];
        }

        // Check for flavor text and append it to the description
        var finalDesc = desc;
        if (achievementFlavorText && achievementFlavorText[name]) {
            finalDesc = desc + '<br><q>' + achievementFlavorText[name] + '</q>';
        }

        var ach = new Game.Achievement(name, finalDesc, finalIcon);

        ach.shortName = name; // Required for Game.Win notification
        ach.ddesc = finalDesc;

        if (isAlwaysShadowAchievement(name)) {
            ach.pool = 'shadow';
            ach.order = order;
        } else if (shadowAchievementMode) {
            ach.pool = 'shadow';
            ach.order = order + 50000; // Add 50,000 to preserve relative ordering
        } else {
            ach.pool = 'normal';
            ach.order = order;
        }

        // preserve existing won state from save data if available
        var existingAchievement = Game.Achievements[name];
        if (existingAchievement && existingAchievement.won === 1) {
            ach.won = 1;
            ach._restoredFromSave = true;

        } else {
            ach.won = 0;

            if (modSaveData && modSaveData.achievements && modSaveData.achievements[name]) {
                var savedWonState = modSaveData.achievements[name].won || 0;
                if (savedWonState > 0) {
                    ach.won = 1;
                    ach._restoredFromSave = true;
                }
            }
        }
        ach.hide = 0;
        ach.vanilla = false; // Mark as non-vanilla achievement

        // Add source text with mod icon and name
        var modName = Game.JNE && Game.JNE.modName ? Game.JNE.modName : 'Just Natural Expansion';
        var sourceText = '<div style="font-size:80%;text-align:center;">From <span style="margin: 0 4px;">' + tinyIcon(modIcon) + '</span> ' + modName + '</div><div class="line"></div>';
        ach.ddesc = sourceText + ach.ddesc;
        ach.desc = sourceText + ach.desc;

        // Store requirement function for checking
        if (requirement) {
            ach.requirement = requirement;
        }

        // If this achievement was restored from save, protect it from vanilla resets
        if (ach._restoredFromSave && ach.won === 1) {
            if (!window.JNE_ProtectedAchievements) {
                window.JNE_ProtectedAchievements = {};
            }
            window.JNE_ProtectedAchievements[name] = 1;
        }

        // Add to our mod achievement list for debug reset
        modAchievementNames.push(name);

        return ach;
}

    function addSourceText(item) {
        var modName = Game.JNE && Game.JNE.modName ? Game.JNE.modName : 'Just Natural Expansion';
        var sourceText = '<div style="font-size:80%;text-align:center;">From <span style="margin: 0 4px;">' + tinyIcon(modIcon) + '</span> ' + modName + '</div><div class="line"></div>';
        item.ddesc = sourceText + item.ddesc;
        item.desc = sourceText + item.desc;
    }

    function markAchievementWonFromSave(achievementName) {
        if (Game.Achievements[achievementName]) {
            // Always set to won when loading from save, regardless of current state
            Game.Achievements[achievementName].won = 1;
            Game.Achievements[achievementName]._restoredFromSave = true;

            // Also update the by-id version if it exists
            if (Game.AchievementsById[achievementName]) {
                Game.AchievementsById[achievementName].won = 1;
                Game.AchievementsById[achievementName]._restoredFromSave = true;
            }
            // No notification for achievements loaded from save
        }
    }

    function markAchievementWon(achievementName) {
        if (accomplishmintInEffect() && accomplishmintSuppressed[achievementName]) return;
        if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
            // Prevent overwriting achievements that were restored from save
            if (Game.Achievements[achievementName]._restoredFromSave && Game.Achievements[achievementName].won) {
                return;
            }
            // Only trigger notification if mod has initialized
            if (modInitialized) {
                try {
                    // Game.Win triggers the notification
                    Game.Win(achievementName);

                    // Force UI update to ensure notification appears
                    if (Game.updateAchievementsMenu) {
                        Game.updateAchievementsMenu();
                    }

                    Game.recalculateGains = 1;
                    Game.storeToRefresh = 1;

                    setTimeout(function() {
                        runUnlockPass();
                    }, 100);

                    // persist the achievement via save
                    if (Game.Write) {
                        setTimeout(() => {
                            Game.Write('CookieClickerSave', Game.Write());
                        }, 100);
                    }
                } catch (e) {
                    console.error('Error calling Game.Win:', e);
                }
            } else if (!modInitialized) {
                // During initialization, just mark as won without notification
                Game.Achievements[achievementName].won = 1;
            }
        }
    }

    function checkAndMarkBeyondTheLeaderboard() {
        if (accomplishmintInEffect() || (Game.JNE && Game.JNE.isLoadingFromSave)) return;
        // Mark "Beyond the Leaderboard" as won if any upgrade is enabled or shadow mode is disabled
        if (modSettings.enableCookieUpgrades || modSettings.enableBuildingUpgrades || modSettings.enableKittenUpgrades || modSettings.enableMinigames || modSettings.enableHeavenlyUpgrades || !shadowAchievementMode) {
            markAchievementWon('Third-party');
            markAchievementWon('Beyond the Leaderboard');

            if (Game.Write) {
                setTimeout(() => {
                    Game.Write('CookieClickerSave', Game.Write());
                }, 100);
            }
        }
    }

    function addUpgradesToGame() {
            if (!upgradeData || typeof upgradeData !== 'object') {
                return;
            }
            removeModCookieUpgradesFromPool();
            removeModKittenUpgradesFromPool();

        // ===== ESSENTIAL GENERIC UPGRADES =====
        // Create essential upgrades that other upgrades depend on
            if (modSettings.enableCookieUpgrades && upgradeData.generic && Array.isArray(upgradeData.generic)) {
                for (var i = 0; i < upgradeData.generic.length; i++) {
                    var upgradeInfo = upgradeData.generic[i];
                        if (upgradeInfo.name === 'Box of improved cookies' ||
                            upgradeInfo.name === 'Order of the Golden Crumb' ||
                            upgradeInfo.name === 'Order of the Impossible Batch' ||
                            upgradeInfo.name === 'Order of the Shining Spoon' ||
                            upgradeInfo.name === 'Order of the Cookie Eclipse' ||
                            upgradeInfo.name === 'Order of the Enchanted Whisk' ||
                            upgradeInfo.name === 'Order of the Eternal Cookie') {
                            try {
                                createGenericUpgrade(upgradeInfo);
                            } catch (e) {
                        console.error('Failed to create essential upgrade:', upgradeInfo.name, e);
                            }
                            }
                        }
                    }

        // ===== BOX OF IMPROVED COOKIES SETUP =====
            //  Ensure "Box of improved cookies" is fully registered before creating cookie upgrades
                if (modSettings.enableCookieUpgrades && Game.Upgrades['Box of improved cookies']) {
                    // Force the upgrade to be fully available in the game's systems
                    Game.Upgrades['Box of improved cookies'].isUnlocked = function() { return this.unlockCondition ? this.unlockCondition() : true; };
                    Game.Upgrades['Box of improved cookies'].isBought = function() { return this.bought > 0; };
                    Game.Upgrades['Box of improved cookies'].canBuy = function() {
                        var hasEnoughMoney = Game.cookies >= this.getPrice();
                        var isUnlocked = this.unlockCondition ? this.unlockCondition() : true;
                        return isUnlocked && hasEnoughMoney && !this.bought;
                    };

                    if (Game.UpgradesByPool && Game.UpgradesByPool['custom']) {
                        if (Game.UpgradesByPool['custom'].indexOf(Game.Upgrades['Box of improved cookies']) === -1) {
                            Game.UpgradesByPool['custom'].push(Game.Upgrades['Box of improved cookies']);
                        }
                    }
                }

        // ===== COOKIE UPGRADES =====
            // Create cookie upgrades only if enabled AND Box upgrade exists
            if (modSettings.enableCookieUpgrades && Game.Upgrades['Box of improved cookies'] && upgradeData.cookie && Array.isArray(upgradeData.cookie)) {
                for (var i = 0; i < upgradeData.cookie.length; i++) {
                    var upgradeInfo = upgradeData.cookie[i];
                    try {
                        createCookieUpgrade(upgradeInfo);
                    } catch (e) {
                    console.error('Failed to create cookie upgrade:', upgradeInfo.name, e);
                    }
                }
            }

        // ===== BUILDING UPGRADES =====
        // Create building upgrades with proper order assignment
            if (modSettings.enableBuildingUpgrades) {

            // Building order starting values
            var buildingOrderStarts = {
                'Cursor': 151, 'Grandma': 201, 'Farm': 301, 'Mine': 401, 'Factory': 501,
                'Bank': 526, 'Temple': 551, 'Wizard tower': 576, 'Shipment': 601,
                'Alchemy lab': 701, 'Portal': 801, 'Time machine': 901, 'Antimatter condenser': 1001,
                'Prism': 1101, 'Chancemaker': 1201, 'Fractal engine': 1301, 'Javascript console': 1401,
                'Idleverse': 1501, 'Cortex baker': 1601, 'You': 1701
            };

            // Group building upgrades by building type
            var buildingGroups = {};

            // Process building upgrades
            if (upgradeData.building && Array.isArray(upgradeData.building)) {
                for (var i = 0; i < upgradeData.building.length; i++) {
                    var upgradeInfo = upgradeData.building[i];
                    var buildingName = upgradeInfo.building;

                    if (!buildingGroups[buildingName]) {
                        buildingGroups[buildingName] = [];
                    }

                    buildingGroups[buildingName].push({
                        upgrade: upgradeInfo,
                        threshold: upgradeInfo.threshold || 0
                    });
                }
            }

            // Process generic upgrades that are building-related
            if (upgradeData.generic && Array.isArray(upgradeData.generic)) {
                for (var i = 0; i < upgradeData.generic.length; i++) {
                    var upgradeInfo = upgradeData.generic[i];

                    // Skip essential upgrades that were already created
                    if (upgradeInfo.name === 'Box of improved cookies' ||
                        upgradeInfo.name === 'Order of the Golden Crumb' ||
                        upgradeInfo.name === 'Order of the Impossible Batch' ||
                        upgradeInfo.name === 'Order of the Shining Spoon' ||
                        upgradeInfo.name === 'Order of the Cookie Eclipse' ||
                        upgradeInfo.name === 'Order of the Enchanted Whisk' ||
                        upgradeInfo.name === 'Order of the Eternal Cookie') {
                        continue;
                    }

                    if (upgradeInfo.building) {
                        var buildingName = upgradeInfo.building;
                        if (!buildingGroups[buildingName]) {
                            buildingGroups[buildingName] = [];
                        }

                        buildingGroups[buildingName].push({
                            upgrade: upgradeInfo,
                            threshold: upgradeInfo.threshold || 0
                        });
                    }
                }
            }

            // Create building upgrades with proper order assignment
            for (var buildingName in buildingGroups) {
                if (buildingGroups.hasOwnProperty(buildingName)) {
                    var group = buildingGroups[buildingName];

                    // Sort by threshold (lower thresholds first)
                    group.sort(function(a, b) {
                        return a.threshold - b.threshold;
                    });

                    // Assign order values
                    var baseOrder = buildingOrderStarts[buildingName] || 2000;
                    for (var j = 0; j < group.length; j++) {
                        var upgradeInfo = group[j].upgrade;

                        // Skip Order of the X upgrades (preserve their existing order)
                        if (upgradeInfo.name && upgradeInfo.name.indexOf('Order of the') === 0) {
                            try {
                                    createGenericUpgrade(upgradeInfo);
                            } catch (e) {
                                console.error('Failed to create Order upgrade:', upgradeInfo.name, e);
                            }
                            continue;
                        }

                        // Assign order: baseOrder + (j + 1) * 0.0001
                        upgradeInfo.order = baseOrder + ((j + 1) * 0.0001);

                        try {
                                createBuildingUpgrade(upgradeInfo);
                        } catch (e) {
                            console.error('Failed to create building upgrade:', upgradeInfo.name, e);
                        }
                    }
                }
            }
        }

        // ===== KITTEN UPGRADES =====
        // Create kitten upgrades with proper order assignment
            if (modSettings.enableKittenUpgrades && upgradeData.kitten && Array.isArray(upgradeData.kitten)) {

            // Sort kitten upgrades by their achievement threshold
                var sortedKittenUpgrades = [];
                for (var i = 0; i < upgradeData.kitten.length; i++) {
                    var upgradeInfo = upgradeData.kitten[i];

                    sortedKittenUpgrades.push({
                        upgrade: upgradeInfo,
                        threshold: upgradeInfo.threshold || 0
                    });
                }

                // Sort by threshold (lower thresholds first)
                sortedKittenUpgrades.sort(function(a, b) {
                    return a.threshold - b.threshold;
                });

            // Create kitten upgrades with proper order assignment
                for (var j = 0; j < sortedKittenUpgrades.length; j++) {
                    var upgradeInfo = sortedKittenUpgrades[j].upgrade;

                    // Assign order: 20001 + (j + 1) * 0.00001
                    upgradeInfo.order = 20001 + ((j + 1) * 0.00001);

                    try {
                        createKittenUpgrade(upgradeInfo);
                    } catch (e) {
                    console.error('Failed to create kitten upgrade:', upgradeInfo.name, e);
                }
            }
        }

        // ===== SAVE DATA INITIALIZATION =====
            //  Initialize missing upgrades in save data
            if (modSaveData && modSaveData.upgrades) {
                var modUpgradeNames = getModUpgradeNames();
                modUpgradeNames.forEach(upgradeName => {
                    if (Game.Upgrades[upgradeName] && !modSaveData.upgrades[upgradeName]) {
                        modSaveData.upgrades[upgradeName] = { bought: 0 };
                    }
                });
        }

        // ===== EXTRA SEASONS =====
        createExtraSeasons();

        // ===== SECTION 10: FINAL SETUP =====
            dedupeCookieUpgradePool();
        // Force store refresh
            setTimeout(() => {
                Game.storeToRefresh = 1;
                Game.upgradesToRebuild = 1;
                refreshVanillaMenu();
            }, 100);

    } // End of addUpgradesToGame function


    var modPermanentSlotBackup = {};
    window.jneModPermanentSlotBackup = modPermanentSlotBackup;
    var cachedModUpgradeNameSet = null;



    function getModUpgradeNameSet() {
        if (!cachedModUpgradeNameSet) {
            cachedModUpgradeNameSet = {};
            var names = getModUpgradeNames();
            for (var i = 0; i < names.length; i++) {
                cachedModUpgradeNameSet[names[i]] = true;
            }
        }
        return cachedModUpgradeNameSet;
    }

    Game.jneGetModUpgradeNameSet = getModUpgradeNameSet;

    function removeModCookieUpgradesFromPool() {
        if (!Game) {
            return;
        }

        if (debugMode) {
            var startMain = Game.cookieUpgrades ? Game.cookieUpgrades.length : 0;
            var startPool = (Game.UpgradesByPool && Array.isArray(Game.UpgradesByPool['cookie'])) ? Game.UpgradesByPool['cookie'].length : 0;
            debugLog('removeModCookieUpgradesFromPool_start', 'main=', startMain, 'pool=', startPool);
        }

        var removedFromMain = 0;
        var removedFromPool = 0;

        if (Game.cookieUpgrades && Array.isArray(Game.cookieUpgrades)) {
            var beforeMain = Game.cookieUpgrades.length;
            for (var i = Game.cookieUpgrades.length - 1; i >= 0; i--) {
                var upgrade = Game.cookieUpgrades[i];
                if (upgrade && upgrade.jneIsCookie) {
                    Game.cookieUpgrades.splice(i, 1);
                    removedFromMain++;
                }
            }
            debugLog('removeModCookieUpgradesFromPool', 'mainPoolBefore=', beforeMain, 'removed=', removedFromMain, 'after=', Game.cookieUpgrades.length);
        }

        if (Game.UpgradesByPool && Array.isArray(Game.UpgradesByPool['cookie'])) {
            var pool = Game.UpgradesByPool['cookie'];
            var beforePool = pool.length;
            for (var j = pool.length - 1; j >= 0; j--) {
                var poolUpgrade = pool[j];
                if (poolUpgrade && poolUpgrade.jneIsCookie) {
                    pool.splice(j, 1);
                    removedFromPool++;
                }
            }
            debugLog('removeModCookieUpgradesFromPool', 'poolBefore=', beforePool, 'removed=', removedFromPool, 'after=', pool.length);
        }

        // stale/duplicate cleanup: remove cookie-pool entries that don't map to the right object anymore
       var dedupeStaleCookies = function(arr, label) {
            if (!Array.isArray(arr)) return;
            var removed = 0;
            for (var k = arr.length - 1; k >= 0; k--) {
                var u = arr[k];
                if (!u) { arr.splice(k, 1); removed++; continue; }
                if (!u.name || Game.Upgrades[u.name] !== u) {
                    arr.splice(k, 1);
                    removed++;
                }
            }
            if (removed > 0 && debugMode) {
                console.log('[JNE] removeModCookieUpgradesFromPool: removed ' + removed + ' stale/duplicate ' + label + ' entries');
            }
        };
        dedupeStaleCookies(Game.cookieUpgrades, 'cookieUpgrades');
        if (Game.UpgradesByPool) dedupeStaleCookies(Game.UpgradesByPool['cookie'], "UpgradesByPool['cookie']");

        if (debugMode) {
            var endMain = Game.cookieUpgrades ? Game.cookieUpgrades.length : 0;
            var endPool = (Game.UpgradesByPool && Array.isArray(Game.UpgradesByPool['cookie'])) ? Game.UpgradesByPool['cookie'].length : 0;
            debugLog('removeModCookieUpgradesFromPool_end', 'main=', endMain, 'pool=', endPool);
        }
    }

    function removeModKittenUpgradesFromPool() {
        if (!Game) {
            return;
        }

        if (Game.UpgradesByPool && Array.isArray(Game.UpgradesByPool['kitten'])) {
            Game.UpgradesByPool['kitten'] = Game.UpgradesByPool['kitten'].filter(function(upgrade) {
                var isModUpgrade = upgrade && modKittenUpgradeNameSet[upgrade.name];
                return !isModUpgrade;
            });
        }
    }

    function dedupeCookieUpgradePool() {
        if (!Game || !Game.cookieUpgrades) {
            return;
        }

        if (debugMode) {
            debugLog('dedupeCookieUpgradePool_start', 'main=', Game.cookieUpgrades.length, 'pool=', (Game.UpgradesByPool && Array.isArray(Game.UpgradesByPool['cookie'])) ? Game.UpgradesByPool['cookie'].length : 0);
        }

        var seen = {};
        var pool = Game.cookieUpgrades;
        var initial = pool.length;
        var duplicatesRemoved = 0;
        for (var i = pool.length - 1; i >= 0; i--) {
            var upgrade = pool[i];
            var name = upgrade && upgrade.name;
            if (!name) {
                continue;
            }
            if (upgrade && upgrade.jneIsCookie && seen[name]) {
                pool.splice(i, 1);
                duplicatesRemoved++;
            } else {
                seen[name] = true;
            }
        }
        if (duplicatesRemoved > 0) {
            debugLog('dedupeCookieUpgradePool', 'mainPoolBefore=', initial, 'removed=', duplicatesRemoved, 'after=', pool.length);
        }

        if (Game.UpgradesByPool && Array.isArray(Game.UpgradesByPool['cookie'])) {
            var poolArr = Game.UpgradesByPool['cookie'];
            seen = {};
            var initialPool = poolArr.length;
            var poolRemoved = 0;
            for (var k = poolArr.length - 1; k >= 0; k--) {
                var poolUpgrade = poolArr[k];
                var poolName = poolUpgrade && poolUpgrade.name;
                if (!poolName) {
                    continue;
                }
                if (poolUpgrade && poolUpgrade.jneIsCookie && seen[poolName]) {
                    poolArr.splice(k, 1);
                    poolRemoved++;
                } else {
                    seen[poolName] = true;
                }
            }
            if (poolRemoved > 0) {
                debugLog('dedupeCookieUpgradePool', 'upgradesByPoolBefore=', initialPool, 'removed=', poolRemoved, 'after=', poolArr.length);
            }
        }

        if (debugMode) {
            var duplicateSummary = [];
            if (Game.cookieUpgrades) {
                var counts = {};
                for (var idx = 0; idx < Game.cookieUpgrades.length; idx++) {
                    var entry = Game.cookieUpgrades[idx];
                    if (!entry || !entry.jneIsCookie) continue;
                    counts[entry.name] = (counts[entry.name] || 0) + 1;
                }
                for (var name in counts) {
                    if (counts.hasOwnProperty(name) && counts[name] > 1) {
                        duplicateSummary.push(name + ':' + counts[name]);
                    }
                }
            }
            debugLog('dedupeCookieUpgradePool_end', 'main=', Game.cookieUpgrades.length, 'pool=', (Game.UpgradesByPool && Array.isArray(Game.UpgradesByPool['cookie'])) ? Game.UpgradesByPool['cookie'].length : 0, 'duplicates=', duplicateSummary.join(',') || 'none');
        }
    }

    function isModUpgradeObj(u) {
        return !!u && (!!getModUpgradeNameSet()[u.name] || !u.vanilla);
    }

    function accomplishmintInEffect() {
        // modSaveData keeps the loaded challengeMode after the run ends, so trust it only while a load is running
        return !!(accomplishmintActive || Game.ascensionMode === ACCOMPLISHMINT_ID || (Game.JNE && Game.JNE.isLoadingFromSave && modSaveData && modSaveData.challengeMode === ACCOMPLISHMINT_ID));
    }

    var slotRestoreUnresolved = {};
    var slotRestoreTimer = null;

    function liveSlotBackup() {
        var out = {}, slots = Game.permanentUpgrades;
        for (var i = 0; i < slots.length; i++) {
            var id = Number(slots[i]);
            var up = id >= 0 ? Game.UpgradesById[id] : null;
            if (up && (i >= 5 || isModUpgradeObj(up))) out[i] = up.name;
        }
        for (var u in slotRestoreUnresolved) {
            if (out[u] === undefined && (slots[u] === -1 || slots[u] === undefined)) out[u] = slotRestoreUnresolved[u];
        }
        return out;
    }

    function setSlotBackup(backup) {
        modPermanentSlotBackup = backup;
        window.jneModPermanentSlotBackup = backup;
        modSettings.permanentSlotBackup = Object.assign({}, backup);
    }

    function capturePermanentSlotBackups() {
        if (!Game.permanentUpgrades || !Game.UpgradesById || Game.ascensionMode == 1) return; // Born Again keeps the old backup
        var backup = liveSlotBackup();
        if (Object.keys(backup).length) setSlotBackup(backup);
    }

    function restoreModPermanentSlots() {
        if (!Game.permanentUpgrades || !Game.Upgrades || Game.ascensionMode == 1) return;

        if (!Object.keys(modPermanentSlotBackup || {}).length && modSettings.permanentSlotBackup) {
            modPermanentSlotBackup = Object.assign({}, modSettings.permanentSlotBackup);
        }

        var restored = false;
        for (var slot in modPermanentSlotBackup) {
            var slotIndex = parseInt(slot, 10);
            var currentId = Game.permanentUpgrades[slotIndex];
            // undefined: vanilla only loads five slots, so slot VI is missing until it is added
            if (currentId !== -1 && currentId !== undefined) {
                delete slotRestoreUnresolved[slotIndex];
                continue;
            }

            var upgradeName = modPermanentSlotBackup[slot];
            var upgradeObj = Game.Upgrades[upgradeName];
            if (!upgradeObj || upgradeObj.id === undefined) {
                slotRestoreUnresolved[slotIndex] = upgradeName;
                continue;
            }
            delete slotRestoreUnresolved[slotIndex];
            Game.permanentUpgrades[slotIndex] = Number(upgradeObj.id);
            if (!upgradeObj.bought && isModUpgradeObj(upgradeObj)) {
                upgradeObj.unlocked = 1;
                upgradeObj.bought = 1;
                if (typeof upgradeObj.vanilla === undefined) upgradeObj.vanilla = 0;
                Game.UpgradesOwned = (Game.UpgradesOwned || 0) + 1;
                if (Game.recalculateGains !== undefined) Game.recalculateGains = 1;
            }
            restored = true;
        }

        if (restored) {
            Game.storeToRefresh = 1;
            Game.upgradesToRebuild = 1;
            // deferred so the menu redraw never runs in the middle of a save load
            setTimeout(refreshVanillaMenu, 0);
        }
        return Object.keys(slotRestoreUnresolved).length;
    }

    // a page load can reach the restore before the mod upgrades exist, so retry for a while
    function startSlotRestoreRetry() {
        if (slotRestoreTimer || !Object.keys(slotRestoreUnresolved).length) return;
        var tries = 0;
        slotRestoreTimer = setInterval(function() {
            var pending = 0;
            try { pending = restoreModPermanentSlots(); } catch (e) { /* stop retrying */ }
            if (!pending || ++tries >= 60) { clearInterval(slotRestoreTimer); slotRestoreTimer = null; }
        }, 500);
    }

    function setupPermanentSlotSaveHook() {
        if (!Game || !Game.WriteSave || Game.WriteSave._jneWriteSaveHooked) {
            return;
        }

        if (!Game._jneOriginalWriteSave) Game._jneOriginalWriteSave = Game.WriteSave;
        Game.WriteSave = function(type) {
            var savedSlots = [];
            var seasonDirty = false;
            var savedSeason, savedBaseSeason, savedSeasonT;
            var challengeCur = null;
            var savedMode = Game.ascensionMode;
            var savedLifetime = null, savedTracking = null, savedCASetting = null, runCounters = null;
            // Blank custom mode + temporary perks before vanilla serializes
            var activeSnap = puzzleModeActive ? puzzleSnapshot : (accomplishmintActive ? accomplishmintSnapshot : null);

            if (activeSnap) {
                challengeCur = takePuzzleSnapshot();
                if (accomplishmintActive) {
                    // Accomplishmint-only state lives outside the vanilla snapshot - swap in pre-run
                    // values so the serialized save contains the real data
                    runCounters = {};
                    accompCounterIO(runCounters, false); // capture run counters (briefly zeroed), restored below
                    accompCounterIO(activeSnap.counters, true);
                    savedLifetime = lifetimeData; lifetimeData = JSON.parse(JSON.stringify(activeSnap.lifetime));
                    savedTracking = modTracking; modTracking = JSON.parse(JSON.stringify(activeSnap.modTracking));
                    savedCASetting = modSettings.enableCookieAge; modSettings.enableCookieAge = !!activeSnap.cookieAgeEnabled;
                    Game.fullDate = activeSnap.fullDate; // restore real fullDate for save serialization
                    // keep the live run values on the snapshot so the mod save can persist them -
                    // the vanilla section still only ever serializes the pre-run state
                    challengeCur.counters = runCounters;
                    challengeCur.lifetime = savedLifetime;
                    challengeCur.modTracking = savedTracking;
                }
                restorePuzzleSnapshot(activeSnap, true);
                Game.ascensionMode = 0;
            }

            // blank mod upgrade ids (they shift between boots) so vanilla only saves its own, the names go in the mod save
            if (Game.permanentUpgrades && Game.UpgradesById) {
                var fresh = liveSlotBackup();
                // mid-load the slots are not restored yet, so keep the loaded names
                if (!(Game.JNE && Game.JNE.isLoadingFromSave)) setSlotBackup(fresh);
                for (var i = 0; i < Game.permanentUpgrades.length; i++) {
                    var up = Game.UpgradesById[Number(Game.permanentUpgrades[i])];
                    if (up && isModUpgradeObj(up)) {
                        savedSlots[i] = Game.permanentUpgrades[i];
                        Game.permanentUpgrades[i] = -1;
                    }
                }
            }

            // blank mod season key before vanilla serializes
            if (!Game.JNE) Game.JNE = {};
            Game.JNE._jneSeasonStateSnapshot = {
                season: Game.season,
                seasonT: Game.seasonT,
                baseSeason: Game.baseSeason
            };
            // only mod season keys are blanked, a forced vanilla season is saved as is
            var blankSeason = !!MOD_SEASONS[Game.season], blankBase = !!MOD_SEASONS[Game.baseSeason];
            if (blankSeason || blankBase) {
                savedSeason = Game.season;
                savedBaseSeason = Game.baseSeason;
                savedSeasonT = Game.seasonT;
                if (blankSeason) { Game.season = ''; Game.seasonT = 0; }
                if (blankBase) Game.baseSeason = '';
                seasonDirty = true;
            }

            Game.JNE._challengeRunSave = challengeCur;
            try {
                var result = Game._jneOriginalWriteSave.call(this, type);
            } finally {
                // Restore permanent slots
                for (var i = 0; i < savedSlots.length; i++) {
                    if (savedSlots[i] !== undefined) {
                        Game.permanentUpgrades[i] = savedSlots[i];
                    }
                }

                if (seasonDirty) {
                    Game.season = savedSeason;
                    Game.baseSeason = savedBaseSeason;
                    Game.seasonT = savedSeasonT;
                }
                Game.JNE._jneSeasonStateSnapshot = null;
                Game.JNE._challengeRunSave = null;

                if (challengeCur) {
                    Game.ascensionMode = savedMode;
                    restorePuzzleSnapshot(challengeCur, true);
                }
                if (savedCASetting !== null) {
                    lifetimeData = savedLifetime;
                    modTracking = savedTracking;
                    modSettings.enableCookieAge = savedCASetting;
                    accompCounterIO(runCounters, true);
                    Game.fullDate = Date.now(); // re-freeze for the run
                }
            }

            return result;
        };
        Game.WriteSave._jneWriteSaveHooked = true;
    }

    // Function for operations that don't save current states - only loads from save
    function recreateUpgradesFromSaveOnly() {
        if (!upgradeData || typeof upgradeData !== 'object') {
            return;
        }

        capturePermanentSlotBackups();
        removeModCookieUpgradesFromPool();
        removeModKittenUpgradesFromPool();

        // reset state on existing upgrades instead of deleting+recreating (that inflates UpgradesN and leaves stale objects)
        var modUpgradeNames = getModUpgradeNames();
        var _enabledNamesSet = {};
        // Build the set of names that SHOULD exist under current settings
        var _addEnabled = function(arr) { if (arr) arr.forEach(function(u) { if (u && u.name) _enabledNamesSet[u.name] = true; }); };
        if (modSettings.enableCookieUpgrades)  { _addEnabled(upgradeData.cookie);  _addEnabled(upgradeData.generic); }
        if (modSettings.enableBuildingUpgrades) { _addEnabled(upgradeData.building); _addEnabled(upgradeData.generic); }
        if (modSettings.enableKittenUpgrades)   { _addEnabled(upgradeData.kitten); }
        // Generic/essential upgrades always enabled
        if (upgradeData.generic) upgradeData.generic.forEach(function(u) { if (u && u.name) _enabledNamesSet[u.name] = true; });
        if (modSettings.enableExtraSeasons) COUPONS.forEach(function(c) { _enabledNamesSet[c[0]] = true; });

        for (var i = 0; i < modUpgradeNames.length; i++) {
            var upgradeName = modUpgradeNames[i];
            // same here, don't delete box contents/garden, HeavenlyUpgrades restores them
            if (heavenlyGardenUpgradeNames.indexOf(upgradeName) !== -1) continue;
            if (heavenlyBoxUpgradeNames.indexOf(upgradeName) !== -1) continue;
            if (Game.Upgrades[upgradeName]) {
                if (_enabledNamesSet[upgradeName]) {
                    // reuse the object, zero state so save-restore below is authoritative
                    Game.Upgrades[upgradeName].bought   = 0;
                    Game.Upgrades[upgradeName].unlocked = 0;
                } else {
                    // Category was disabled, actually remove it from the store.
                    delete Game.Upgrades[upgradeName];
                }
            }
        }

        // Create any upgrades that don't exist yet (create functions guard against
        // duplicates; see jneExistsGuard checks inside each create*Upgrade function).
        createUpgrades();
        addUpgradesToGame();

        // Apply save data states (the ONLY source of truth)
        if (modSaveData && modSaveData.upgrades) {
            for (var upgradeName in modSaveData.upgrades) {
                if (Game.Upgrades[upgradeName]) {
                    Game.Upgrades[upgradeName].bought = modSaveData.upgrades[upgradeName].bought || 0;
                    if (Game.Upgrades[upgradeName]._coupon && (Game.Upgrades[upgradeName].bought || modSaveData.upgrades[upgradeName].unlocked)) Game.Upgrades[upgradeName].unlocked = 1;
                }
            }
        }

        restoreModPermanentSlots();
        startSlotRestoreRetry();
        resetUnlockStateCache();

        // If the HU module is already initialized, restore bought states synchronously.
        // On a fresh page load it isn't ready yet, and its own init load() handles it.
        if (Game.JNE && Game.JNE.HeavenlyUpgrades &&
            typeof Game.JNE.HeavenlyUpgrades.restoreBoughtNow === 'function') {
            Game.JNE.HeavenlyUpgrades.restoreBoughtNow();
        }
    }

    function updateAchievementPools() {
        // Loop through all our mod achievements
        for (var i = 0; i < modAchievementNames.length; i++) {
            var achievementName = modAchievementNames[i];
            var achievement = Game.Achievements[achievementName];

            if (achievement) {
                if (isAlwaysShadowAchievement(achievementName)) {
                    achievement.pool = 'shadow';
                    continue; // Skip the normal pool switching logic for this achievement
                }

                if (shadowAchievementMode) {
                    // Move to shadow pool
                    if (achievement.pool !== 'shadow') {
                        achievement.pool = 'shadow';
                        achievement.order = achievement.order + 50000;
                    }
                } else {
                    // Move to normal pool
                    if (achievement.pool === 'shadow') {
                        achievement.pool = 'normal';
                        achievement.order = achievement.order - 50000;
                    }
                }
            }
        }

        // Force UI update
        if (Game.updateAchievementsMenu) {
            Game.updateAchievementsMenu();
        }

        // Force the game to recalculate gains to update milk progress and kitten bonuses
        if (Game.CalculateGains) {
            Game.CalculateGains();
        }
    }

    function createBuildingAchievements(buildingType, names, thresholds, baseOrder, baseIcon, customIcons, buildingOrders) {
        var achievements = [];
        var building = Game.ObjectsById[buildingType];
        if (!building) return achievements;

        for (var i = 0; i < names.length && i < thresholds.length; i++) {
            var amount = thresholds[i];
            var name = names[i];
            var buildingLabel = building.plural || (building.single + 's');
            var desc = "Have <b>" + Beautify(amount) + " "+ buildingLabel + "</b>.";
            var requirement = (function(buildingType, amount) {
                return function() {
                    var buildingObj = Game.ObjectsById[buildingType];
                    var currentAmount = buildingObj ? buildingObj.amount : 0;
                    var shouldUnlock = buildingObj && currentAmount >= amount;

                    return shouldUnlock;
                };
            })(buildingType, amount);

            var icon = customIcons && customIcons[i] ? customIcons[i] : baseIcon;
            var order = (buildingOrders && buildingOrders[i] !== undefined) ? buildingOrders[i] : (baseOrder + (i + 1) * 0.01);
            var ach = createAchievement(name, desc, icon, order, requirement);
            if (ach) {
                achievements.push(ach);
            }
        }

        return achievements;
    }

    function hasAllBuildingsAtLeast(threshold) {
        var minAmount = Infinity;
        for (var buildingName in Game.Objects) {
            if (!Game.Objects.hasOwnProperty(buildingName)) {
                continue;
            }

            var building = Game.Objects[buildingName];
            if (building && typeof building.amount === 'number') {
                minAmount = Math.min(building.amount, minAmount);
            }
        }

        if (minAmount === Infinity) {
            return false;
        }

        return minAmount >= threshold;
    }

    // Shared function to count garden plants
    function countGardenPlants() {
        if (!Game.Objects['Farm'] || !Game.Objects['Farm'].minigame) return { unlocked: 0, total: 0 };

        var M = Game.Objects['Farm'].minigame;

        // Use vanilla game's built-in counters
        return { unlocked: M.plantsUnlockedN || 0, total: M.plantsN || 0 };
    }

    // Centralized function to count challenge achievements won
    function countChallengeAchievements() {
        var challengeAchievementNames = ['Hardercorest', 'Hardercorest-er', 'The Final Countdown', 'Really more of a dog person', 'Gilded Restraint', 'Back to Basic Bakers', 'Modest Portfolio', 'Difficult Decisions', 'Laid in Plain Sight', 'I feel the need for seed', 'Holiday Hoover', 'Merry Mayhem', 'Second Life, First Click', 'We don\'t need no heavenly chips', 'Precision Nerd', 'Treading water', 'Bouncing the last cheque', 'Massive Inheritance'];
        var wonCount = 0;
        for (var i = 0; i < challengeAchievementNames.length; i++) {
            var achievementName = challengeAchievementNames[i];
            if (Game.Achievements[achievementName] && Game.Achievements[achievementName].won) {
                wonCount++;
            }
        }
        return wonCount;
    }
    //the switch achivement checking system is a bit dated but we still use it for simple checks
    function createRequirementFunction(type, threshold) {
        return function() {
            try {
                switch(type) {
                    case 'cps':
                        return Game.cookiesPsRaw >= threshold;
                    case 'click':
                        // Special case for Click of the Titans achievement
                        if (threshold === "clickOfTitans") {
                            return false; // Always false, achievement is awarded directly
                        }
                        return Game.handmadeCookies >= threshold;
                    case 'wrinkler':
                        return Game.JNE.getLifetimeWrinklers() >= threshold;
                    case 'shinyWrinkler':
                        // Track shiny wrinklers popped (me.type==1)
                        return Game.JNE.getLifetimeShinyWrinklers() >= threshold;
                    case 'clickler':
                        return Game.JNE.getLifetimeClicklers() >= threshold;
                    case 'cookieFish':
                        return false; // Awarded directly on fish pop
                    case 'reindeer':
                        return Game.JNE.getLifetimeReindeer() >= threshold;
                    case 'lanternClicks':
                        return Game.JNE.getLifetimeLanterns() >= threshold;
                    case 'zodiacVisits':
                        return Game.JNE.getZodiacVisitCount() >= threshold;
                    case 'goldenCookies':
                        return Game.goldenClicks >= threshold;
                    case 'wrathCookies':
                        return Game.JNE.getLifetimeWrathCookies() >= threshold;
                    // gardenSacrifices case handled by seedlog case below
                    case 'cookieClicks':
                        return Game.JNE.getLifetimeCookieClicks() >= threshold;
                    case 'stockMarketAssets':
                        return Game.JNE.getLifetimeStockMarketAssets() >= threshold;
                    case 'spell':
                        return Game.Objects['Wizard tower'].minigame &&
                               Game.Objects['Wizard tower'].minigame.spellsCastTotal >= threshold;
                    case 'freeSugarLump':
                        return Game.Achievements['Sweet Sorcery'] && Game.Achievements['Sweet Sorcery'].won;
                    case 'gardenHarvest':
                        return Game.Objects['Farm'].minigame &&
                               Game.Objects['Farm'].minigame.harvestsTotal >= threshold;
                    case 'cookiesAscension':
                        return (Game.cookiesEarned || 0) >= threshold;
                    case 'forfeited':
                        // Check total cookies forfeited across all ascensions
                        return (Game.cookiesReset || 0) >= threshold;
                    case 'totalBuildings':
                        // Calculate total buildings owned
                        var buildingsOwned = 0;
                        for (var i in Game.Objects) {
                            buildingsOwned += Game.Objects[i].amount;
                        }
                        return buildingsOwned >= threshold;
                    case 'everything':
                        var minAmount = 100000;
                        for (var i in Game.Objects) {
                            minAmount = Math.min(Game.Objects[i].amount, minAmount);
                        }
                        return minAmount >= threshold;
                  case 'seedlog':
                        var lifetimeGardenSacrifices = (Game.Objects['Farm'].minigame && Game.Objects['Farm'].minigame.convertTimes) || 0;
                        return lifetimeGardenSacrifices >= threshold;
                    case 'allKittensOwned':
                        var vanillaKittens = ['Kitten helpers', 'Kitten workers', 'Kitten engineers', 'Kitten overseers', 'Kitten managers', 'Kitten accountants', 'Kitten specialists', 'Kitten experts', 'Kitten consultants', 'Kitten assistants to the regional manager', 'Kitten marketeers', 'Kitten analysts', 'Kitten executives', 'Kitten admins', 'Kitten strategists', 'Kitten angels', 'Kitten wages', 'Fortune #103'];
                        var modKittens = kittenUpgradeNames;

                        if (threshold <= 18) {
                            // Check if all vanilla kittens are owned (Kitten Jamoree)
                            for (var i = 0; i < vanillaKittens.length; i++) {
                                if (!Game.Has(vanillaKittens[i])) return false;
                            }
                            return true;
                        } else {
                            // Check if all vanilla + mod kittens are owned (Kitten Fiesta)
                            var allKittens = vanillaKittens.concat(modKittens);
                            for (var j = 0; j < allKittens.length; j++) {
                                if (!Game.Has(allKittens[j])) return false;
                            }
                            return true;
                        }
                    case 'stockmarket':
                        // For negative thresholds (losses), check current run profit only
                        // For positive thresholds (gains), check lifetime total
                        if (threshold < 0) {
                            if (!Game.Objects['Bank'].minigame) return false;
                            return Game.Objects['Bank'].minigame.profit <= threshold;
                        } else {
                            var lifetimeStockMarket = Game.JNE.getLifetimeStockMarketAssets();
                            return lifetimeStockMarket >= threshold;
                        }
                    case 'stockBrokers':
                        if (!Game.Objects['Bank'].minigame) return false;
                        return (Game.Objects['Bank'].minigame.brokers || 0) >= threshold;
                    case 'theFinalChallenger':
                        // Check if threshold challenge achievements are won (uses centralized count function)
                        return countChallengeAchievements() >= threshold;
                    case 'butterBiscuit750':
                        return hasAllBuildingsAtLeast(750);
                    case 'butterBiscuit800':
                        return hasAllBuildingsAtLeast(800);
                    case 'butterBiscuit850':
                        return hasAllBuildingsAtLeast(850);
                    case 'butterBiscuit900':
                        return hasAllBuildingsAtLeast(900);
                    case 'butterBiscuit950':
                        return hasAllBuildingsAtLeast(950);
                    case 'butterBiscuit1000':
                        return hasAllBuildingsAtLeast(1000);
                    case 'gardenSeedsTime':
                        var plantCount = countGardenPlants();

                        if (!lifetimeData.lastGardenSacrificeTime) {
                            return false;
                        }

                        var currentTime = Date.now();
                        var timeElapsed = currentTime - lifetimeData.lastGardenSacrificeTime;

                        if (plantCount.unlocked < plantCount.total) {
                            return false;
                        }

                        return timeElapsed <= threshold;
                    case 'seasonalDropsTime':
                        if (!Game.startDate) return false; // No start date means achievement not unlocked

                        var currentTime = Date.now();
                        var timeElapsed = currentTime - Game.startDate;

                        if (timeElapsed > threshold) return false;

                        // Check Easter condition
                        var easterComplete = Game.GetHowManyEggs && Game.GetHowManyEggs() >= 20;

                        // Check Halloween condition
                        var halloweenComplete = Game.Has('Skull cookies') && Game.Has('Ghost cookies') &&
                                              Game.Has('Bat cookies') && Game.Has('Slime cookies') &&
                                              Game.Has('Pumpkin cookies') && Game.Has('Eyeball cookies') &&
                                              Game.Has('Spider cookies');

                        // Check Christmas condition
                        var christmasComplete = Game.Has('Christmas tree biscuits') && Game.Has('Snowflake biscuits') &&
                                               Game.Has('Snowman biscuits') && Game.Has('Holly biscuits') &&
                                               Game.Has('Candy cane biscuits') && Game.Has('Bell biscuits') &&
                                               Game.Has('Present biscuits');

                        // Check Valentine's condition - probably want to test all biscuits here, prism is last earned but it can be carried over
                        var valentinesComplete = Game.Has('Prism heart biscuits');

                        return easterComplete && halloweenComplete && christmasComplete && valentinesComplete;

                    case 'cookieClicks':
                        return Game.JNE.getLifetimeCookieClicks() >= threshold;
                    case 'pledges':
                        var lifetimePledges = Game.JNE.getLifetimePledges();
                        return lifetimePledges >= threshold;
                    case 'prestigeUpgrades':
                        var prestigeUpgradesOwned = 0;
                        for (var i in Game.Upgrades) {
                            if (Game.Upgrades[i].bought && Game.Upgrades[i].pool == 'prestige' && Game.Upgrades[i].vanilla == 1) prestigeUpgradesOwned++;
                        }
                        return prestigeUpgradesOwned >= threshold;
                    case 'allBuildingsLevel10':
                        for (var buildingName in Game.Objects) {
                            var building = Game.Objects[buildingName];
                            if (!building || building.level < threshold) {
                                return false;
                            }
                        }
                        return true;
                    case 'seasonSwitches':
                        return (Game.seasonUses || 0) >= threshold;
                    case 'seasonalReindeer':
                        return true; // Always return true as these are handled elsewhere
                    case 'sugarLumps':
                        return (Game.lumps || 0) >= threshold;


                    case 'templeSwaps':
                        if (threshold === 100) {
                            return (modTracking.templeSwapsTotal || 0) >= threshold;
                        } else if (threshold === 86400) {
                            // Check if all gods have been used for at least 24 hours
                            var allGodsUsed = true;
                            var requiredTime = 86400 * 1000; // milliseconds
                            // complete list of available gods from the pantheon
                            var allAvailableGods = [];
                            if (Game.Objects['Temple'] && Game.Objects['Temple'].minigame && Game.Objects['Temple'].minigame.godsById) {
                                var pantheon = Game.Objects['Temple'].minigame;
                                for (var i = 0; i < pantheon.godsById.length; i++) {
                                    if (pantheon.godsById[i] && pantheon.godsById[i].name) {
                                        allAvailableGods.push(pantheon.godsById[i].name);
                                    }
                                }
                            }

                            // Check each available god's total time
                            for (var i = 0; i < allAvailableGods.length; i++) {
                                var godName = allAvailableGods[i];

                                // tracked time for this god (0 if never used)
                                var godTime = modTracking.godUsageTime[godName] || 0;

                                // Add current slot time if this god is currently slotted
                                if (modTracking.currentSlottedGods && modTracking.currentSlottedGods[godName]) {
                                    var slotStartTime = modTracking.currentSlottedGods[godName];
                                    if (typeof slotStartTime === 'number' && slotStartTime > 0) {
                                        godTime += Date.now() - slotStartTime;
                                    }
                                }

                                if (godTime < requiredTime) {
                                    allGodsUsed = false;
                                    break;
                                }
                            }

                            // guard against false positive when pantheon isn't loaded
                            return allGodsUsed && allAvailableGods.length >= 10;
                        }
                        return false;
                    case 'soilChanges':
                        return (modTracking.soilChangesTotal || 0) >= threshold;
                    case 'buildingsSold':
                        // Calculate total buildings sold using a shared helper
                        return Game.JNE.getBuildingsSoldTotal() >= threshold;
                    case 'tickerClicks':
                        return (Game.TickerClicks || 0) >= threshold;
                    case 'wrathCookies':
                        return Game.JNE.getLifetimeWrathCookies() >= threshold;
                    case 'goldenCookieTime':
                        if (!Game.startDate) return false; // No start date means achievement not unlocked

                        var currentTime = Date.now();
                        var timeElapsed = currentTime - Game.startDate;

                        // Check if within time limit and golden cookie was clicked (this run only)
                        return timeElapsed <= threshold && (Game.goldenClicksLocal || 0) > 0;
                    case 'wrinklerTime':
                        if (!Game.startDate) return false; // No start date means achievement not unlocked

                        var currentTime = Date.now();
                        var timeElapsed = currentTime - Game.startDate;

                        // Check if within time limit and wrinkler was popped (this run only)
                        // Prefer our session delta if available; fallback to Game.wrinklersPopped
                        var wrinklersThisRun = (sessionDeltas && typeof sessionDeltas.wrinklersPopped === 'number')
                            ? sessionDeltas.wrinklersPopped
                            : (Game.wrinklersPopped || 0);
                        return timeElapsed <= threshold && wrinklersThisRun > 0;
                    case 'wrinklerBankDouble':
                        return modTracking.bankSextupledByWrinkler || false;
                    case 'hardcoreNoHeavenly':
                        if (Game.Has('Heavenly chip secret')) return false;

                        for (var buildingName in Game.Objects) {
                            var building = Game.Objects[buildingName];
                            if (!building || building.amount < threshold) {
                                return false;
                            }
                        }

                        return true;

                    case 'hardcoreNoGoldenCookies':
                        // Check if in Born Again mode or hasn't ascended yet
                        if (!(Game.ascensionMode == 1 || Game.resets == 0)) return false;

                        if ((Game.cookiesEarned || 0) < threshold) return false;
                        if ((Game.goldenClicksLocal || 0) > 0) return false;

                        return true;
                    case 'hardcoreCursorsAndGrandmas':
                        if (!(Game.ascensionMode == 1 || Game.resets == 0)) return false;
                        if ((Game.cookiesPs || 0) < threshold) return false;

                        for (var buildingName in Game.Objects) {
                            if (buildingName !== 'Cursor' && buildingName !== 'Grandma') {
                                var building = Game.Objects[buildingName];
                                var bought = building.bought || 0;
                                if (bought > 0) {
                                    return false; // They ever owned this building type
                                }
                            }
                        }

                        return true;
                    case 'hardcoreModestPortfolio':
                        if (!(Game.ascensionMode == 1 || Game.resets == 0)) return false;
                        if ((Game.cookiesEarned || 0) < threshold) return false;

                        for (var buildingName in Game.Objects) {
                            if ((Game.Objects[buildingName].amount || 0) > 10) {
                                return false;
                            }
                        }

                        if (Game.JNE.getBuildingsSoldTotal() > 0) {
                            return false;
                        }

                        return true;
                    case 'hardcoreDifficultDecisions':
                        if (!(Game.ascensionMode == 1 || Game.resets == 0)) return false;

                        // Count total buildings owned
                        var difficultDecisionsBuildingsOwned = 0;
                        for (var buildingName in Game.Objects) {
                            difficultDecisionsBuildingsOwned += (Game.Objects[buildingName].amount || 0);
                        }

                        // Count total upgrades owned
                        var totalUpgradesOwned = Game.UpgradesOwned || 0;

                        // Calculate current combined total
                        var currentCombinedTotal = difficultDecisionsBuildingsOwned + totalUpgradesOwned;

                        // track max combined total for this run
                        if (!currentRunData.maxCombinedTotal) currentRunData.maxCombinedTotal = 0;
                        if (currentCombinedTotal > currentRunData.maxCombinedTotal) {
                            currentRunData.maxCombinedTotal = currentCombinedTotal;
                        }

                        if (currentRunData.maxCombinedTotal > 25) {
                            return false;
                        }

                        if ((Game.cookiesEarned || 0) < threshold) return false;

                        return true;
                    case 'hardcoreLaidInPlainSight':
                        // Check if in Born Again mode
                        if (!(Game.ascensionMode == 1 || Game.resets == 0)) return false;

                        if ((Game.cookiesPsRaw || 0) < threshold) return false;

                        for (var buildingName in Game.Objects) {
                            if ((Game.Objects[buildingName].bought || 0) > 0) {
                                return false;
                            }
                        }

                        return true;
                    case 'hardcorePrecisionNerd':
                        // Check if player has the required amount of cookies (accounting for decimal precision)
                        // Accept values within ±1 of the threshold precision by butt
                        if (Game.cookies < (threshold - 1) || Game.cookies > (threshold + 1)) {
                            // Reset timer if amount is wrong
                            if (currentRunData.precisionNerdTimer) {
                                currentRunData.precisionNerdTimer = null;
                            }
                            return false;
                        }

                        // Initialize timer if not already started
                        if (!currentRunData.precisionNerdTimer) {
                            currentRunData.precisionNerdTimer = Date.now();
                        }

                        // Check if 60 seconds have passed
                        var elapsedTime = (Date.now() - currentRunData.precisionNerdTimer) / 1000;
                        if (elapsedTime >= 60) {
                            // Achievement completed, reset timer
                            currentRunData.precisionNerdTimer = null;
                            return true;
                        }

                        return false;
                    case 'hardcoreTreadingWater':

                        // Check if Solgreth is slotted
                        var temple = Game.Objects['Temple'];
                        var M = temple ? temple.minigame : null;
                        if (M && M.gods['selfishness'] && Game.hasGod('selfishness')) {
                            return false;
                        }

                        // Check if CPS is 0 or negative (with wrinkler sucking)
                        var cpsCondition = (Game.cookiesPs <= 0) || (Game.cpsSucked >= 1);
                        if (!cpsCondition) {
                            debugLog('hardcoreTreadingWater: CPS condition not met, cookiesPs:', Game.cookiesPs, 'cpsSucked:', Game.cpsSucked);
                            return false;
                        }

                        var totalBuildings = 0;
                        for (var buildingName in Game.Objects) {
                            totalBuildings += (Game.Objects[buildingName].amount || 0);
                        }
                        if (totalBuildings <= 1000) {
                            debugLog('hardcoreTreadingWater: Building count not met, totalBuildings:', totalBuildings);
                            return false;
                        }

                        debugLog('hardcoreTreadingWater: All conditions met, cookiesPs:', Game.cookiesPs, 'cpsSucked:', Game.cpsSucked, 'totalBuildings:', totalBuildings);

                        var currentBuffs = Object.keys(Game.buffs).length;
                        if (currentBuffs !== 0) return false;

                        return true;
                    case 'hardcoreBouncingLastCheque':
                        // Check if player has earned at least 1 million cookies
                        if ((Game.cookiesEarned || 0) < 1000000) return false;

                        // Check if current bank has less than 10 cookies
                        if ((Game.cookies || 0) >= 11) return false;

                        return true;
                    case 'hardcoreMassiveInheritance':
                        // Have a bank of at least 1 novemdecillion within 10 minutes of ascending (any mode)
                        if (!Game.startDate) return false;
                        var now = Date.now();
                        var elapsed = now - Game.startDate;
                        if (elapsed > 600000) return false; // 10 minutes in ms
                        return (Game.cookies || 0) >= 1e60;
                    case 'orderEternalCookie':
                        return Game.Has('Order of the Eternal Cookie');

                    // These achievement types are handled by checkModAchievements() instead
                    case 'buffs':
                    case 'goldenWrinkler':
                    case 'hardercorest':
                    case 'hardercorester':
                    case 'hardcoreFinalCountdown':
                    case 'hardcoreNoKittens':
                    case 'vanillaAchievements':
                    case 'botanicalPerfection':
                        return false; // Handled by checkModAchievements()
                    case 'accomplishmint':
                        return false; // Awarded by teardownAccomplishmint()

                    default:
                        console.warn('Unknown achievement type:', type);
                        return false;
                }
            } catch (e) {
                console.warn('Error in requirement function for type:', type, e);
                return false;
            }
        };
    }

    // flavor text for achievements, needed since we build them in bulk
    var achievementFlavorText = window.JNEData ? window.JNEData.achievementFlavorText : {};

    // Achievement data structure
    var achievementData = window.JNEData ? window.JNEData.achievementData : null;

    // Upgrade data structure
    var upgradeData = window.JNEData ? window.JNEData.upgradeData : null;
    // building/kitten unlocks come from the def's building + threshold (data.js has no condition code)
    if (upgradeData) {
        upgradeData.building.forEach(function(u) {
            u.unlockCondition = function() {
                var b = Game.Objects[u.building];
                return !!b && b.amount >= u.threshold;
            };
        });
        upgradeData.kitten.forEach(function(u) {
            u.unlockCondition = function() { return Game.AchievementsOwned >= u.threshold; };
        });
    }
    // one bit per non-Christmas season; a save may hold fewer bits, the missing ones read as 0
    var seasonalReindeerData = '000000';

    function getSeasonIndex(season) {
        var seasonMap = {
            'valentines': 0,
            'fools': 1,
            'easter': 2,
            'halloween': 3,
            'lunarnewyear': 4,
            'thanksgiving': 5
        };
        return seasonMap[season] !== undefined ? seasonMap[season] : -1;
    }

    // Create seasonal reindeer achievements
    function createSeasonalReindeerAchievements() {
        var seasonalData = achievementData.other.seasonalReindeer;
        if (!seasonalData || !seasonalData.orders) return;

        createAchievement(
            seasonalData.names[0],
            seasonalData.descs[0],
            seasonalData.customIcons[0],
            seasonalData.orders[0],
            function() {
                // all six seasons; a short saved string must not pass early
                for (var i = 0; i < 6; i++) {
                    if (seasonalReindeerData.charAt(i) !== '1') return false;
                }
                return true;
            }
        );
    }

    // minimum base pay before zodiac and potion multipliers
    var LANTERN_FLOOR = 168, TURKEY_FLOOR = 25;

    // shared seasonal base pay for lanterns and turkeys: income share, buff scaling, then the floor
    function gainReward(floor) {
        var val = Game.cookiesPs * 60;
        //good enough for orteil
        if (Game.hasBuff('Elder frenzy')) val *= 0.5;
        if (Game.hasBuff('Frenzy')) val *= 0.75;
        var moni = Math.max(floor, val);
        // Whisper of Boreas: "Seasonal rewards", so it covers turkeys too
        var whisper = Game.hasBuff('Whisper of Boreas') || Game.hasBuff('Whisper of Boreas (misbrewed)');
        if (whisper) moni *= whisper.power;
        return moni;
    }

    // lantern-only modifier: the zodiac
    function lanternMods(moni) {
        var zodiac = Game.JNE.getCurrentLunarZodiac();
        var valMod = 1;
        if (zodiac && zodiac.animal === 'Monkey') valMod = 1.20;
        if (zodiac && zodiac.animal === 'Rooster') valMod = 1.50;
        return moni * (1 + (valMod - 1) * getZodiacEffectMultiplier()); // Apply seasons god bonus
    }

    function createLanternShimmerType() {
        if (!Game.shimmerTypes || Game.shimmerTypes['lantern']) return;
        Game.shimmerTypes['lantern'] = {
            reset: function() {
                // Always compute min/max so the spawn math never divides by 0
                this.minTime = this.getMinTime(this);
                this.maxTime = this.getMaxTime(this);
                if (Game.season !== 'lunarnewyear') return; // Skip time reset outside season
                this.n = 0;
                this.time = -1;
                this.spawned = 0;
            },
            initFunc: function(me) {
                // Fail-fast if not in Lunar New Year season
                if (Game.season !== 'lunarnewyear') { me.die(); return; }

                // Play spawn sound if sound selector is on something that makes sound
                if (!this.spawned && Game.chimeType != 0 && Game.ascensionMode != 1) {
                    PlaySound(jneArt('lanternSound'), 0.5);
                }

                me.x = Math.floor(Math.random() * Math.max(0, Game.bounds.right - Game.bounds.left - 256) + Game.bounds.left + 128) - 128;
                me.y = Game.bounds.bottom + 128;

                var lanternImages = [
                    { key: 'lantern1', width: 100, height: 200 },
                    { key: 'lantern2', width: 82, height: 200 },
                    { key: 'lantern3', width: 127, height: 200 }
                ];
                var randomLantern = lanternImages[Math.floor(Math.random() * lanternImages.length)];

                me.l.style.width = randomLantern.width + 'px';
                me.l.style.height = randomLantern.height + 'px';
                me.l.style.backgroundImage = 'url(' + jneArt(randomLantern.key) + ')';
                me.l.style.backgroundSize = 'contain';
                me.l.style.backgroundRepeat = 'no-repeat';
                me.l.style.opacity = '0';
                me.l.style.display = 'none'; // shown once the delay ends and it is placed, so it is never clickable at the corner
                me.l.setAttribute('alt', 'Lantern');

                var dur = 4 + Math.random() * 2; // 4-6s base, randomized
                var zodiac = Game.JNE.getCurrentLunarZodiac();
                var zodiacMult = getZodiacEffectMultiplier();
                var durMod = 1;
                if (zodiac && zodiac.animal === 'Sheep') durMod = 1.50;
                if (zodiac && zodiac.animal === 'Monkey') durMod = 1.20;
                durMod = 1 + (durMod - 1) * zodiacMult; // Apply seasons god bonus
                dur *= durMod;

                me.dur = dur;
                me.delay = Math.ceil(0.25 * Game.fps);
                me.life = Math.ceil(Game.fps * me.dur) + me.delay;
                me.sizeMult = 1;

                me.swayFreq = (0.08 + Math.random() * 0.08) / durMod;   // 0.08-0.16
                me.swayAmp  = 6 + Math.random() * 18;        // 6-24 px horizontal drift
                me.swayPhase = Math.random() * Math.PI * 2;  // random start phase
                me.tiltFreq = (0.12 + Math.random() * 0.10) / durMod;  // 0.12-0.22
                me.tiltAmp  = 6 + Math.random() * 12;        // 6-18 deg tilt
            },
            updateFunc: function(me) {
                // Allow existing lanterns to finish
                var t = me.life;

                // give it 1/4 a second for sound to play
                if (me.delay > 0) {
                    me.delay--;
                    me.life--;
                    if (me.life <= 0) { this.missFunc(me); me.die(); }
                    return;
                }

                if (me.l.style.display !== 'block') me.l.style.display = 'block';
                var progress = 1 - (t / (Game.fps * me.dur));
                var curve = 1 - Math.pow(progress * 2 - 1, 12);
                me.l.style.opacity = curve;
                // Upward travel and horizontal sway and tilt
                var xDrift = Math.sin(t * me.swayFreq + me.swayPhase) * me.swayAmp;
                var yPos   = me.y - (Game.bounds.bottom - Game.bounds.top + 256) * progress;
                var tilt   = Math.sin(t * me.tiltFreq + me.swayPhase) * me.tiltAmp;
                var scale  = me.sizeMult * (1 + Math.sin(me.id * 0.53) * 0.1);
                me.l.style.transform = 'translate(' + (me.x + xDrift) + 'px,' + yPos + 'px) rotate(' + tilt + 'deg) scale(' + scale + ')';
                me.life--;
                if (me.life <= 0) { this.missFunc(me); me.die(); }
            },
            popFunc: function(me) {
                modTracking.lanternsClicked = (modTracking.lanternsClicked || 0) + 1;
                var moni = lanternMods(gainReward(LANTERN_FLOOR));
                Game.Earn(moni);
                if (typeof PotionsM !== 'undefined' && PotionsM && PotionsM.reagentRoll && PotionsM.reagentRoll('flower_petals', 0.15)) PotionsM._addReagent('flower_petals', 1, 'lantern');
                var moniStr = loc('%1 cookie', LBeautify(moni));
                Game.Notify('You found a lantern!', 'The lantern gives you ' + moniStr + '.', JNE.icon(23, 24, 'custom'), 6);
                Game.Popup('<div style="font-size:80%;">+' + moniStr + '</div>', Game.mouseX, Game.mouseY);
                Game.SparkleAt(Game.mouseX, Game.mouseY);
                PlaySound('snd/shimmerClick.mp3');
                me.die();
            },
            missFunc: function(me) {},
            spawnsOnTimer: true,
            spawnConditions: function() {
                return Game.season === 'lunarnewyear';
            },
            spawned: 0,
            time: 0,
            minTime: 0,
            maxTime: 0,
            getTimeMod: function(me, m) {
                var zodiac = Game.JNE.getCurrentLunarZodiac();
                var zodiacMult = Game.JNE.getZodiacEffectMultiplier();
                var spawnMod = 1;
                if (zodiac && zodiac.animal === 'Dog') spawnMod = 0.50;
                if (zodiac && zodiac.animal === 'Monkey') spawnMod = 0.80;

                spawnMod = 1 - (1 - spawnMod) * zodiacMult;
                m *= spawnMod;

                m *= decoctionSpawnMod();

                if (zodiacMult > 1) {
                    var godLvl = Game.hasGod && Game.hasGod('seasons') > 0 ? Game.hasGod('seasons') : 0;
                    if (godLvl == 1) m *= 0.95;
                    else if (godLvl == 2) m *= 0.90;
                    else if (godLvl == 3) m *= 0.85;
                }
                return Math.ceil(Game.fps * 60 * m);
            },
            getMinTime: function(me) {
                var m = 2;
                return this.getTimeMod(me, m);
            },
            getMaxTime: function(me) {
                var m = 4;
                return this.getTimeMod(me, m);
            }
        };
        Game.shimmerTypes['lantern'].reset();
    }

    // Seasons LNY/Thanksgiving
    var EXTRA_SEASONS = [
        {
            key: 'lunarnewyear', name: 'Lunar New Year', trigger: 'Lunar biscuit', order: 24001,
            icon: [9, 12], endIcon: [6, 13],
            achievements: [
                { name: 'Yi Lu Fa', desc: 'Click <b>168 lanterns</b> across all ascensions.<q>愿你一路发财</q>', order: 22400.1701, icon: [9, 12, 'custom'], req: createRequirementFunction('lanternClicks', 168) },
                { name: 'For My Whole Life', desc: 'Click <b>1,314 lanterns</b> across all ascensions.<q>一生一世，富足安康</q>', order: 22400.1702, icon: [12, 16, 'custom'], req: createRequirementFunction('lanternClicks', 1314) },
                { name: 'Everything Everywhere All at Once', desc: 'Experience every Lunar Zodiac for at least 2 hours(continuously).<q>十二生肖，十二时辰，一位极有耐心的烘焙师。</q>', order: 22400.1703, icon: [10, 11, 'custom'], req: createRequirementFunction('zodiacVisits', 12) }
            ],
            desc: 'Triggers <b>Lunar New Year season</b> for the next 24 hours.<br>Triggering another season will cancel this one.<br>Cost scales with unbuffed CpS and increases with every season switch.<q>财源广进</q>',
            windowActive: function() { return isLunarNewYearSeason(); },
            // zodiac notice and lantern reset replace the default start message
            onStart: function() {
                var zodiac = Game.JNE.getCurrentLunarZodiac();
                Game.Notify('Lunar New Year has started!', "It's the year of the " + zodiac.animal, Game.Upgrades['Lunar biscuit'].icon, 4);
                if (Game.shimmerTypes && Game.shimmerTypes['lantern']) Game.shimmerTypes['lantern'].reset();
            },
            header: function() {
                if (Game.season !== 'lunarnewyear') return '';
                var zodiac = Game.JNE.getCurrentLunarZodiac();
                return '<div style="text-align:center;"><b>Year of the ' + zodiac.animal + '</b><br><small>' + zodiac.effect + '</small><div class="line"></div></div>';
            }
        },
        {
            key: 'thanksgiving', name: 'Thanksgiving', trigger: 'Cornucopia biscuit', order: 24002,
            icon: [18, 15], endIcon: null,
            achievements: [
            { name: 'Gobble gobble', order: 22400.1704, icon: [18, 16, 'custom'],
              desc: 'Collect <b>200 turkeys</b> across all ascensions.<q>Almost the national bird of America, it probably would have made the meal more awkward though</q>',
              req: function() { return Game.JNE.getLifetimeTurkeys() >= 200; } },
            { name: 'The consumerist', order: 22400.1705, icon: [29, 21, 'main'],
              desc: 'Collect <b>all Black Friday coupons</b>.<q>A riot disguised as mindless consumerism, what\'s not to like?</q>',
              req: function() { return COUPONS.every(function(c) { return Game.Has(c[0]); }); } },
            { name: 'Dinner first', order: 22400.1706, icon: [18, 15, 'custom'],
              desc: 'Collect a turkey during a <b>cookie storm</b>.<q>Tryptophan induced coma not included</q>',
              req: function() { return false; } } // awarded directly on catch
            ],
            desc: 'Triggers <b>Thanksgiving season</b> for the next 24 hours.<br>Triggering another season will cancel this one.<br>Cost scales with unbuffed CpS and increases with every season switch.<q>Be thankful for what you have. Be hungry for what you want.</q>',
            windowActive: function() { return isThanksgivingSeason(); },
            // starts by itself during its window if no season is set
            forceInWindow: true,
            afterCreate: function() {
                COUPONS.forEach(function(c) {
                    new Game.Upgrade(c[0], c[2] + '<q>' + c[3] + '</q>', 1, JNE.icon(c[4], 11, 'custom'));
                    Game.last.priceFunc = couponCost; Game.last.order = COUPON_ORDER[c[1]] || 24001.99; Game.last.ddesc = Game.last.desc; Game.last._coupon = true;
                    if (c[0] === 'The Gods Must Be Clearance') Game.last.buyFunction = syncPantheonClearanceTooltip;
                    if (Game.seasonDrops && Game.seasonDrops.indexOf(c[0]) < 0) Game.seasonDrops.push(c[0]); // Keepsakes / Regifting
                });
            },
            header: function() {
                var names = COUPONS.map(function(c) { return c[0]; });
                var owned = names.filter(function(n) { return Game.Has(n); }).length;
                return Game.listTinyOwnedUpgrades(names) + '<br><br>You\'ve clipped <b>' + owned + '/' + names.length + '</b> coupons.<div class="line"></div>';
            }
        }
    ];

    function createExtraSeasons() {
        if (!modSettings.enableExtraSeasons) return;
        var created = false;
        EXTRA_SEASONS.forEach(function(s) {
            if (Game.Upgrades[s.trigger]) return;
            created = true;
            Game.seasons[s.key] = {
                name: s.name, start: s.name + ' season has started!', over: s.name + ' season is over.', trigger: s.trigger,
                endIcon: s.endIcon && JNE.icon(s.endIcon[0], s.endIcon[1], 'custom')
            };
            new Game.Upgrade(s.trigger, s.desc, Game.seasonTriggerBasePrice, JNE.icon(s.icon[0], s.icon[1], 'custom'));
            Game.last.season = s.key;
            Game.last.order = s.order;
            Game.last.ddesc = Game.last.desc;
            if (s.afterCreate) s.afterCreate();
        });
        if (!created) return;
        // computeSeasons rebinds every trigger's handlers, so the custom ones go on after it
        Game.computeSeasons();
        Game.computeSeasonPrices();
        EXTRA_SEASONS.forEach(applySeasonHandlers);
    }

    // the mod save restores only mod seasons, never over a newer timed vanilla season
    function restoreModSeason(ss) {
        if (!ss || !MOD_SEASONS[ss.season] || !Game.seasons || !Game.seasons[ss.season]) return false;
        if (Game.season && Game.season !== Game.baseSeason && Game.seasonT > 0) return false;
        Game.season = ss.season;
        Game.seasonT = ss.seasonT || 0;
        return true;
    }

    // a save with a timed season running (seasonT>0) and exactly one trigger owned, but no forced season
    // written, would otherwise load as natural; the owned trigger names the season
    function repairLostForcedSeason() {
        if (!Game.seasons || !(Game.seasonT > 0)) return;
        if (Game.season && Game.season !== Game.baseSeason) return;
        var found = '', n = 0;
        for (var k in Game.seasons) {
            var up = Game.seasons[k].triggerUpgrade;
            if (up && up.bought) { found = k; n++; }
        }
        if (n !== 1 || found === Game.season) return;
        Game.season = found;
        Game.storeToRefresh = 1;
        Game.upgradesToRebuild = 1;
    }

    // exactly one season trigger shows as owned: the running timed season's
    function settleSeasonTriggers() {
        if (!Game.seasons || !Game.seasons[Game.season] || !(Game.seasonT > 0)) return;
        for (var k in Game.seasons) {
            var up = Game.seasons[k].triggerUpgrade;
            if (!up) continue;
            var want = k === Game.season ? 1 : 0;
            if (up.bought === want) continue;
            up.bought = want;
            Game.UpgradesOwned += want ? 1 : -1;
        }
        Game.upgradesToRebuild = 1;
        Game.storeToRefresh = 1;
    }

    // Like vanilla, a window season is decided at load from the date: active while its window is open,
    // announced on load, and ended on load if its window closed while the game was closed.
    // A timed season the player bought keeps running (restoreModSeason handles it).
    function resolveExtraSeasonsOnLoad(ss) {
        if (!Game.seasons) return;
        EXTRA_SEASONS.forEach(function(s) {
            var def = Game.seasons[s.key];
            if (!def) return;
            var icon = Game.Upgrades[s.trigger] && Game.Upgrades[s.trigger].icon;
            var savedNatural = !!ss && ss.season === s.key && !(ss.seasonT > 0);
            if (s.windowActive()) {
                Game.baseSeason = s.key;
                if (!Game.season || (Game.season === s.key && Game.seasonT <= 0)) {
                    Game.season = s.key;
                    Game.seasonT = -1;
                    // the year is picked when the season starts and kept while it runs
                    if (s.key === 'lunarnewyear' && Game.JNE) Game.JNE.lunarZodiacLocked = (savedNatural && ss.lunarZodiac) || null;
                    if (s.onStart) s.onStart();
                    else Game.Notify(def.start + '<div class="line"></div>', '', icon, 4);
                }
            } else {
                if (Game.baseSeason === s.key) Game.baseSeason = '';
                if ((Game.season === s.key && Game.seasonT <= 0) || savedNatural) {
                    Game.Notify(def.over, '', def.endIcon || icon, 4);
                    Game.season = '';
                    Game.seasonT = 0;
                }
            }
            Game.storeToRefresh = 1;
            Game.upgradesToRebuild = 1;
        });
    }

    function applySeasonHandlers(s) {
        var up = Game.Upgrades[s.trigger];
        up.buyFunction = function() {
            Game.seasonUses += 1;
            if (Game.JNE) Game.JNE.lunarZodiacLocked = null; // a new season start picks its year again
            Game.computeSeasonPrices();
            for (var i in Game.seasons) {
                var me = Game.Upgrades[Game.seasons[i].trigger];
                if (me.name != this.name) { Game.Lock(me.name); Game.Unlock(me.name); }
            }
            if (Game.season != '' && Game.season != this.season) {
                var endIcon = Game.seasons[Game.season].endIcon || Game.seasons[Game.season].triggerUpgrade.icon;
                Game.Notify(Game.seasons[Game.season].over + '<div class="line"></div>', '', endIcon, 4);
            }
            Game.season = this.season;
            Game.seasonT = Game.getSeasonDuration();
            if (s.onStart) s.onStart();
            else Game.Notify(Game.seasons[this.season].start + '<div class="line"></div>', '', this.icon, 4);
            if (Game.Objects['Grandma'] && Game.Objects['Grandma'].redraw) Game.Objects['Grandma'].redraw();
            Game.storeToRefresh = 1;
            Game.upgradesToRebuild = 1;
        };
        if (typeof CCSE !== 'undefined' && Game.customUpgrades) {
            Game.customUpgrades[s.trigger] = { name: up.name, buyFunction: [up.buyFunction] };
        }
        up.descFunc = function() {
            var header = s.header ? s.header() : '';
            return '<div style="text-align:center;">' + header + Game.saySeasonSwitchUses() + '<div class="line"></div></div>' + this.ddesc;
        };
        up.displayFuncWhenOwned = function() {
            return '<div style="text-align:center;">Time remaining:<br><b>' + (Game.Has('Eternal seasons') ? 'forever' : Game.sayTime(Game.seasonT, -1)) + '</b><div style="font-size:80%;">(Click again to cancel season)</div></div>';
        };
        if (Game.Has('Season switcher')) Game.Unlock(s.trigger);
        if (s.windowActive()) {
            Game.baseSeason = s.key;
            if (s.forceInWindow && !Game.season) { Game.season = s.key; Game.seasonT = -1; }
        }
        // after a load, a season still running means its trigger was bought
        settleSeasonTriggers();
    }

    var MOD_SEASONS = { lunarnewyear: 1, thanksgiving: 1 };
    var COUPONS = [
        ['Coupon Code', 'Javascript console', 'Grants <b>1 additional</b> Terminal slot.', 'Verified working October 2014.', 19],
        ['Your Other Half Off', 'You', 'Clone Escape cooldown is <b>15%</b> faster.', 'All selves are final, you must continue to be yourself at all times.', 22],
        ['A Steep Discount', 'Alchemy lab', 'Brew time is <b>10%</b> faster.', 'Glug glug glug.', 6],
        ['Refer a Friend', 'Fractal engine', 'Downline actions last <b>10%</b> longer.', 'It’s not a pyramid scheme. It’s a reverse funnel.', 18],
        ['Yard sale', 'Farm', 'Garden plants mutate <b>10%</b> more.', 'Everything must grow!', 2],
        ['Unlimited free refills', 'Wizard tower', 'Mana recharges <b>5%</b> faster.', 'Now serving bottomless mana. The bottom is closer than advertised.', 15],
        ['The Gods Must Be Clearance', 'Temple', 'Pantheon cooldowns are <b>10%</b> faster.', 'Now available without Coca-Cola bottles.', 14],
        ['Overstock Sale', 'Bank', 'Stock Market loans last <b>10%</b> longer.', 'NINJA please.', 13]
    ];
    var COUPON_ORDER = { 'Farm': 24001.01, 'Bank': 24001.02, 'Temple': 24001.03, 'Wizard tower': 24001.04, 'Alchemy lab': 24001.05, 'Fractal engine': 24001.06, 'Javascript console': 24001.07, 'You': 24001.08 };
    var TURKEY_FRAMES = ['0 0', '-128px 0'];
    var TURKEY_WOBBLE = 30;
    var JNE_ASSET_GH = 'https://raw.githubusercontent.com/dfsw/Just-Natural-Expansion/main/assets/';
    var JNE_ASSET_CDN = 'https://cdn.jsdelivr.net/gh/dfsw/Just-Natural-Expansion@main/assets/';
    var JNE_ART = {
        turkey: 'thanksgiving/turkey.png',
        coupons: 'thanksgiving/coupons.png',
        lantern1: 'lunarny/lantern1.png',
        lantern2: 'lunarny/lantern2.png',
        lantern3: 'lunarny/lantern3.png',
        lanternSound: 'lunarny/lantern.mp3',
        turkeySound: 'thanksgiving/turkey.mp3'
    };
    var JNE_ART_CDN = {};
    function jneArt(key) { return (JNE_ART_CDN[key] ? JNE_ASSET_CDN : JNE_ASSET_GH) + JNE_ART[key]; }
    window.jneArt = jneArt;
    Object.keys(JNE_ART).forEach(function(key) {
        var fail = function() { JNE_ART_CDN[key] = true; };
        if (/Sound$/.test(key)) {
            if (typeof Audio === 'undefined') return;
            var snd = new Audio();
            snd.preload = 'metadata';
            snd.onerror = fail;
            snd.src = jneArt(key);
        } else {
            if (typeof Image === 'undefined') return;
            var img = new Image();
            img.onerror = fail;
            img.src = jneArt(key);
        }
    });
    var SELEBRAK_MORE = [0, 0.15, 0.10, 0.05], SELEBRAK_SLOWER = [0, 0.10, 0.07, 0.03]; // by god slot (diamond/ruby/jade)

    // Wednesday before US Thanksgiving through the Tuesday after
    function isThanksgivingSeason() {
        var d = new Date(), y = d.getFullYear(), tg = new Date(y, 10, 22 + (4 - new Date(y, 10, 1).getDay() + 7) % 7); // 4th Thursday
        var diff = Math.round((new Date(y, d.getMonth(), d.getDate()) - tg) / 864e5);
        return diff >= -1 && diff <= 5;
    }

    //15 minute then double each time
    function couponCost() {
        var owned = COUPONS.filter(function(c) { return Game.Upgrades[c[0]] && Game.Upgrades[c[0]].bought; }).length;
        return Game.unbuffedCps * 60 * 15 * Math.pow(2, owned);
    }

    // roll for a drop, then pick among the coupons not yet found
    Game.JNE.rollCoupon = function(chance) {
        if (Game.season !== 'thanksgiving' || Math.random() >= chance * Game.dropRateMult()) return;
        var left = COUPONS.filter(function(c) { var u = Game.Upgrades[c[0]]; return u && !u.unlocked && !u.bought; });
        if (!left.length) return;
        var u = Game.Upgrades[left[Math.floor(Math.random() * left.length)][0]];
        Game.Unlock(u.name);
        Game.Notify(u.name, 'You found a coupon!', u.icon, 6);
    };

    // x/y are the top-left corner; heading toward the middle of the screen
    function turkeyCentreAngle(me, b) {
        return Math.atan2((b.top + b.bottom) / 2 - 64 - me.y, (b.left + b.right) / 2 - 64 - me.x) + (Math.random() - 0.5) * 0.3;
    }

    // grace period: if a heading would leave the screen within the travel distance, aim at the centre instead
    function turkeyAngle(me, ang, travel, b) {
        var x = me.x + Math.cos(ang) * travel, y = me.y + Math.sin(ang) * travel, m = TURKEY_WOBBLE;
        if (x >= b.left + m && x + 128 <= b.right - m && y >= b.top + m && y + 128 <= b.bottom - m) return ang;
        return turkeyCentreAngle(me, b);
    }

    function decoctionSpawnMod() {
        if (Game.hasBuff('Decoction of Winter (misbrewed)')) return Infinity;
        return Game.hasBuff('Decoction of Winter') ? 0.75 : 1;
    }

    function createTurkeyShimmerType() {
        if (!Game.shimmerTypes || Game.shimmerTypes['turkey']) return;
        var god = function(t) { return t[Game.hasGod ? (Game.hasGod('seasons') || 0) : 0] || 0; };
        var S = 128;
        Game.shimmerTypes['turkey'] = {
            reset: function() {
                this.minTime = this.getMinTime(this);
                this.maxTime = this.getMaxTime(this);
                if (Game.season !== 'thanksgiving') return;
                this.n = 0; this.time = -1; this.spawned = 0;
            },
            initFunc: function(me) {
                if (Game.season !== 'thanksgiving') { me.die(); return; }
                if (!this.spawned && Game.chimeType != 0 && Game.ascensionMode != 1) PlaySound(jneArt('turkeySound'), 0.5);
                var b = Game.bounds;
                me.x = Math.random() < 0.5 ? b.left - 100 : b.right;
                me.y = b.top + (b.bottom - b.top) * (0.2 + Math.random() * 0.6) - 64; // middle band: never starts on an edge
                me.base = 0.8 * 2 * (b.bottom - b.top + 256) / (5 * Game.fps) * (1 - god(SELEBRAK_SLOWER)); // 20% slower than 2x lantern speed
                me.ang = turkeyAngle(me, turkeyCentreAngle(me, b), Game.fps * 3 * me.base, b);
                me.spd = me.base; me.turn = 15; me.age = 0; me.amp = TURKEY_WOBBLE; me.ph = Math.random() * Math.PI * 2;
                var s = me.l.style;
                s.width = s.height = S + 'px'; s.backgroundImage = 'url(' + jneArt('turkey') + ')';
                s.backgroundSize = '256px 128px'; s.backgroundRepeat = 'no-repeat'; s.opacity = '1';
                s.backgroundPosition = TURKEY_FRAMES[Math.floor(Math.random() * TURKEY_FRAMES.length)];
                s.display = 'none'; // shown by updateFunc once placed, so it is never clickable at the corner
                me.l.setAttribute('alt', 'Turkey');
            },
            updateFunc: function(me) {
                var b = Game.bounds, grace = Game.fps * 3;
                if (!me.exiting && --me.turn <= 0) { // frequent, chaotic direction changes
                    me.turn = 8 + Math.floor(Math.random() * 16);
                    me.ang += (Math.random() - 0.5) * 4.4;
                    if (me.age < grace) me.ang = turkeyAngle(me, me.ang, (grace - me.age) * me.spd, b);
                }
                me.x += Math.cos(me.ang) * me.spd;
                me.y += Math.sin(me.ang) * me.spd;
                me.age++;
                // drawn position: the path plus a sine wave sideways to the heading; the wobble fades out once leaving
                if (me.exiting && me.amp > 0) me.amp--;
                var wob = me.amp * Math.sin(me.age * 0.14 + me.ph);
                var px = me.x - Math.sin(me.ang) * wob, py = me.y + Math.cos(me.ang) * wob;
                me.px = px; me.py = py;
                var inView = px < b.right && px + S > b.left && py < b.bottom && py + S > b.top;
                var fullyIn = px >= b.left && px + S <= b.right && py >= b.top && py + S <= b.bottom;
                if (fullyIn) me.seen = 1;
                if (inView) me.inView = (me.inView || 0) + 1;
                if (!me.exiting) {
                    if (me.seen && !fullyIn) me.exiting = 1;
                    else if ((me.inView || 0) >= Game.fps * 7) {
                        me.exiting = 1;
                        me.ang = Math.atan2(py + S / 2 - (b.top + b.bottom) / 2, px + S / 2 - (b.left + b.right) / 2);
                    }
                }
                if ((me.exiting && !inView) || me.age > Game.fps * 60) { me.die(); return; }
                if (me.l.style.display !== 'block') me.l.style.display = 'block';
                me.l.style.transform = 'translate(' + px + 'px,' + py + 'px) scaleX(' + (Math.cos(me.ang) < 0 ? -1 : 1) + ')'; // art faces right
            },
            popFunc: function(me) {
                modTracking.turkeysCaught = (modTracking.turkeysCaught || 0) + 1;
                var dinner = Game.Achievements['Dinner first'];
                if (dinner && !dinner.won && Game.hasBuff('Cookie storm')) Game.Win('Dinner first');
                var moni = gainReward(TURKEY_FLOOR), moniStr = loc('%1 cookie', LBeautify(moni));
                Game.Earn(moni);
                Game.Notify('You caught a turkey!', 'The turkey gives you ' + moniStr + '.', JNE.icon(18, 16, 'custom'), 6);
                Game.Popup('<div style="font-size:80%;">+' + moniStr + '</div>', Game.mouseX, Game.mouseY);
                Game.SparkleAt(Game.mouseX, Game.mouseY);
                PlaySound('snd/shimmerClick.mp3');
                Game.JNE.rollCoupon(0.20);
                var P = window.PotionsM;
                if (P && P.G && (P.G.reagents['rabbit_feet'] || 0) < 5) P.reagentRollOne(['rabbit_feet'], 'shimmer');
                me.die();
            },
            missFunc: function() {},
            spawnsOnTimer: true,
            spawnConditions: function() { return Game.season === 'thanksgiving'; },
            spawned: 0, time: 0, minTime: 0, maxTime: 0,
            getMinTime: function() { return Math.ceil(Game.fps * 60 * 2 / (1 + god(SELEBRAK_MORE)) * decoctionSpawnMod()); },
            getMaxTime: function() { return Math.ceil(Game.fps * 60 * 4 / (1 + god(SELEBRAK_MORE)) * decoctionSpawnMod()); }
        };
        Game.shimmerTypes['turkey'].reset();
    }

    function shortenPantheonCooldown(m) {
        if (!Game.Has('The Gods Must Be Clearance') || m.swaps >= 3) return;
        var t = m.swaps == 0 ? 1000 * 60 * 60 * 16 : m.swaps == 1 ? 1000 * 60 * 60 * 4 : 1000 * 60 * 60;
        m.swapT -= t * 0.1;
    }

    function syncPantheonClearanceTooltip() {
        var el = document.getElementById('templeSwaps'), t = el && el.getAttribute('onmouseover');
        if (t && Game.Has('The Gods Must Be Clearance')) el.setAttribute('onmouseover', [1, 4, 16].reduce(function(a, h) { var s = 3600 * h * Game.fps; return a.split(escape('after ' + Game.sayTime(s) + '.')).join(escape('after ' + Game.sayTime(s * 0.9, -1) + '.')); }, t));
    }

    // mod minigames check Game.Has inline
    function hookCouponMinigames() {
        var farm = Game.Objects['Farm'].minigame, temple = Game.Objects['Temple'].minigame;
        if (farm && farm.getMuts && !farm.getMuts._jne) { // Yard sale
            var origMuts = farm.getMuts;
            farm.getMuts = function() { var r = origMuts.apply(this, arguments); if (Game.Has('Yard sale')) r.forEach(function(m) { m[1] *= 1.10; }); return r; };
            farm.getMuts._jne = 1;
        }
        if (temple && temple.logic && !temple.logic._jne) {
            var origLogic = temple.logic;
            temple.logic = function() {
                var before = this.swaps;
                origLogic.apply(this, arguments);
                if (this.swaps > before) shortenPantheonCooldown(this);
            };
            temple.logic._jne = 1;
        }
        if (temple && temple.useSwap && !temple.useSwap._jne) {
            var origUse = temple.useSwap;
            temple.useSwap = function() { var r = origUse.apply(this, arguments); shortenPantheonCooldown(temple); return r; };
            temple.useSwap._jne = 1;
        }
        if (temple && !temple._jneTip) { temple._jneTip = 1; syncPantheonClearanceTooltip(); } // tooltip was built at launch
        if (Game.useSwap && temple && Game.useSwap !== temple.useSwap) Game.useSwap = temple.useSwap; // Game.useSwap is the same function
        if (!Game.gainBuff._jneOverstock) {
            var origGain = Game.gainBuff;
            Game.gainBuff = function(type, time) {
                var args = Array.prototype.slice.call(arguments);
                if (/^loan \d$/.test(type) && Game.Has('Overstock Sale') && !Game.JNE._isRestoringData) args[1] = time * 1.1;
                return origGain.apply(this, args);
            };
            Game.gainBuff._jneOverstock = true;
        }
    }

    // Each season owns its achievements: created with extra seasons, removed (won state kept) when off
    function setExtraSeasonAchievements(on) {
        EXTRA_SEASONS.forEach(function(s) {
            s.achievements.forEach(function(d) {
                var a = Game.Achievements[d.name];
                if (on) {
                    if (!modSettings.enableExtraSeasons || a) return;
                    createAchievement(d.name, d.desc, JNE.icon(d.icon[0], d.icon[1], d.icon[2]), d.order, d.req, null);
                    if (window.JNE_ProtectedAchievements && window.JNE_ProtectedAchievements[d.name]) markAchievementWonFromSave(d.name);
                } else {
                    if (a && a.won) (window.JNE_ProtectedAchievements = window.JNE_ProtectedAchievements || {})[d.name] = 1;
                    if (a) delete Game.Achievements[d.name];
                    var idx = modAchievementNames.indexOf(d.name);
                    if (idx !== -1) modAchievementNames.splice(idx, 1);
                }
            });
        });
    }

      // Initialize tracking and auxiliary states
    function initializeShinyWrinklerTracking() {
        // Initialize tracking variables (only if they don't already exist)
        if (modTracking.shinyWrinklersPopped === undefined) modTracking.shinyWrinklersPopped = 0;
        if (!modTracking.previousWrinklerStates) modTracking.previousWrinklerStates = {};
        if (!modTracking.bankSextupledByWrinkler) modTracking.bankSextupledByWrinkler = false;
    }

    function initializeTempleSwapTracking() {
        if (modTracking.templeSwapsTotal === undefined) modTracking.templeSwapsTotal = 0;
        if (modTracking.previousTempleSwaps === undefined) modTracking.previousTempleSwaps = 0;
    }

    function initializeSoilChangeTracking() {
        if (modTracking.soilChangesTotal === undefined) modTracking.soilChangesTotal = 0;
        // Always reset baseline on (re)load so the first observed soil type does not count as a change
        modTracking.previousSoilType = null;
    }



    // Track pantheon god usage time
    function trackGodUsage() {
        // Skip during ascension/reset to avoid triggering vanilla Pantheon bugs
        if (Game.OnAscend || Game.AscendTimer > 0) return;

        // Only track if pantheon is available
        if (!Game.Objects['Temple'] || !Game.Objects['Temple'].minigame) return;

        var pantheon = Game.Objects['Temple'].minigame;
        var currentTime = Date.now();

        if (!pantheon || !pantheon.slot || !Array.isArray(pantheon.slot)) return;

        // Initialize god usage tracking if not already done
        if (!modTracking.godUsageTime || Object.keys(modTracking.godUsageTime).length === 0) {
            modTracking.godUsageTime = {};
            // Initialize with saved lifetime data
            if (!lifetimeData.godUsageTime) {
                lifetimeData.godUsageTime = {};
            }
                for (var godName in lifetimeData.godUsageTime) {
                    modTracking.godUsageTime[godName] = lifetimeData.godUsageTime[godName] || 0;
            }
        }

        var currentTime = Date.now();

        // Check each slot for currently slotted gods
        var newSlottedGods = {};


        for (var slot = 0; slot < pantheon.slot.length; slot++) {
            var godId = pantheon.slot[slot];

            if (godId >= 0 && pantheon.godsById && pantheon.godsById[godId]) {
                var god = pantheon.godsById[godId];
                var godName = god.name || `god_${godId}`;

                // Initialize tracking for this god if not already done
                if (!modTracking.godUsageTime[godName]) {
                    modTracking.godUsageTime[godName] = 0;
                }
                if (!lifetimeData.godUsageTime) {
                    lifetimeData.godUsageTime = {};
                }
                if (!lifetimeData.godUsageTime[godName]) {
                    lifetimeData.godUsageTime[godName] = 0;
                }

                // If this god was already slotted, keep their original slot time
                // Otherwise, start tracking from now
                if (modTracking.currentSlottedGods && modTracking.currentSlottedGods[godName]) {
                    newSlottedGods[godName] = modTracking.currentSlottedGods[godName];
                } else {
                    newSlottedGods[godName] = currentTime;
                }
            }
        }

        // Process gods that are no longer slotted (accumulate their time)
        if (modTracking.currentSlottedGods) {
            for (var prevGodName in modTracking.currentSlottedGods) {
                // Only process gods that are no longer in the new slot configuration
                if (!newSlottedGods[prevGodName]) {
                    var slotStartTime = modTracking.currentSlottedGods[prevGodName];
                    if (typeof slotStartTime === 'number' && slotStartTime > 0) {
                        var timeSlotted = currentTime - slotStartTime;

                        // Add this time to the god's total usage
                        if (!modTracking.godUsageTime[prevGodName]) {
                            modTracking.godUsageTime[prevGodName] = 0;
                        }
                        modTracking.godUsageTime[prevGodName] += timeSlotted;

                // Also update lifetime data
                        if (!lifetimeData.godUsageTime) {
                            lifetimeData.godUsageTime = {};
                        }
                        if (!lifetimeData.godUsageTime[prevGodName]) {
                            lifetimeData.godUsageTime[prevGodName] = 0;
                }
                        lifetimeData.godUsageTime[prevGodName] += timeSlotted;
                    }
                }
            }
        }

        modTracking.currentSlottedGods = newSlottedGods;
    }

    // ===== UPGRADES SYSTEM =====
    // Import upgrades and saving functionality from upgrades.js

    // CPS-scaling upgrade price calculation (100 years of CPS with 10 duovigintillion minimum)



    // Create upgrades function
    function createUpgrades() {
        checkAndMarkBeyondTheLeaderboard();

        try {
            if (!upgradeData || typeof upgradeData !== 'object') {
                return;
            }

            // All upgrades are now created in addUpgradesToGame() to avoid duplication

        } catch (e) {
            console.error('Error in createUpgrades:', e);
        }
    }

    // Unified upgrade validation function
    function validateUpgradeData(upgradeInfo, requiredFields, upgradeType) {
        // Basic validation
        if (!upgradeInfo || !upgradeInfo.name || typeof upgradeInfo.price !== 'number' || !upgradeInfo.icon) {
            return false;
        }

        // Price validation
        if (!isFinite(upgradeInfo.price) || upgradeInfo.price < 0) {
            return false;
        }

        // Required fields validation
        for (var i = 0; i < requiredFields.length; i++) {
            var field = requiredFields[i];
            if (typeof upgradeInfo[field] !== 'number' || !isFinite(upgradeInfo[field]) || upgradeInfo[field] < 0) {
                return false;
            }
        }

        return true;
    }

    // Unified upgrade registration function
    function registerUpgrade(upgradeInfo, upgradeType, customProperties) {
        try {
            var upgrade = Game.Upgrades[upgradeInfo.name];

            if (!upgrade) {
                console.warn('Failed to create ' + upgradeType + ' upgrade:', upgradeInfo.name);
                return false;
            }

            if (!upgrade.icon) {
                console.warn('Upgrade has null icon, setting default:', upgradeInfo.name);
                upgrade.icon = [0, 0, getSpriteSheet('main')];
            }

            upgrade.desc = upgradeInfo.desc;
            upgrade.ddesc = upgradeInfo.ddesc;

            if (customProperties) {
                for (var prop in customProperties) {
                    if (customProperties.hasOwnProperty(prop)) {
                        upgrade[prop] = customProperties[prop];
                    }
                }
            }

            // Add required functions if they don't exist
            var requiredFunctions = {
                isVaulted: function() { return false; },
                isUnlocked: function() { return this.unlocked; },
                isBought: function() { return this.bought > 0; },
                getPrice: function() { return this.price; },
                buy: function() {
                    if (Game.cookies >= this.price) {
                        Game.cookies -= this.price;
                        this.bought = 1;
                        if (Game.CountsAsUpgradeOwned(this.pool)) {
                            Game.UpgradesOwned = (Game.UpgradesOwned || 0) + 1;
                        }
                        Game.recalculateGains = 1;

                        // persist the purchase via save
                        if (Game.Write) {
                            setTimeout(() => {
                                Game.Write('CookieClickerSave', Game.Write());
                            }, 100);
                        }

                        return true;
                    } else {
                    return false;
                    }
                }
            };

            for (var funcName in requiredFunctions) {
                if (!upgrade[funcName]) {
                    upgrade[funcName] = requiredFunctions[funcName];
                }
            }

            // Add to appropriate upgrade pool
            if (Game.UpgradesByPool) {
                if (upgradeInfo.kitten) {
                    if (!Game.UpgradesByPool['kitten']) {
                        Game.UpgradesByPool['kitten'] = [];
                    }
                    Game.UpgradesByPool['kitten'].push(upgrade);
                }
                if (upgradeInfo.pool === 'custom' && Game.UpgradesByPool['custom']) {
                    Game.UpgradesByPool['custom'].push(upgrade);
                }
            }

            // Add source text
            addSourceText(upgrade);

            return true;
        } catch (e) {
            console.error('Error registering ' + upgradeType + ' upgrade:', upgradeInfo.name, e);
            return false;
        }
    }
    // Create generic upgrade (refactored)
    function createGenericUpgrade(upgradeInfo) {
        if (!validateUpgradeData(upgradeInfo, [], 'generic')) {
            return;
        }

        // Guard: reuse existing upgrade object instead of calling new Game.Upgrade().
        if (Game.Upgrades && Game.Upgrades[upgradeInfo.name]) {
            return;
        }

        try {
            // Handle CPS-scaling upgrades using vanilla game's priceFunc system
            if (upgradeInfo.name === 'Order of the Golden Crumb' || upgradeInfo.name === 'Order of the Impossible Batch' ||
                upgradeInfo.name === 'Order of the Shining Spoon' || upgradeInfo.name === 'Order of the Cookie Eclipse' ||
                upgradeInfo.name === 'Order of the Enchanted Whisk' || upgradeInfo.name === 'Order of the Eternal Cookie') {

                // Process icon to convert string sprite sheet names to URLs
                var processedIcon = processIcon(upgradeInfo.icon);

                // Create upgrade exactly like vanilla game does
                new Game.Upgrade(upgradeInfo.name, upgradeInfo.ddesc, 999, processedIcon);

                // priceFunc depends on upgrade type
                if (upgradeInfo.name === 'Order of the Eternal Cookie') {
                    // 1000 years of CPS with 1 trevigintillion minimum
                    Game.last.priceFunc = function() {
                        var cpsCost = Game.unbuffedCps * 60 * 60 * 24 * 365 * 1000;
                        var minPrice = 1e72; // 1 trevigintillion cookies
                        return Math.max(cpsCost, minPrice);
                    };
                } else {
                    // 250 years of CPS with 1 douvigintillion minimum for other Order upgrades
                    Game.last.priceFunc = function() {
                        var cpsCost = Game.unbuffedCps * 60 * 60 * 24 * 365 * 250;
                        var minPrice = 1e69; // 1 douvigintillion cookies
                        return Math.max(cpsCost, minPrice);
                    };
                }

                var upgrade = Game.last;

                // unlockCondition if provided (critical for CPS-scaling upgrades)
                if (upgradeInfo.unlockCondition) {
                    upgrade.unlockCondition = upgradeInfo.unlockCondition;
                }

                upgrade.pool = upgradeInfo.pool || '';
                upgrade.desc = upgradeInfo.desc;
                upgrade.ddesc = upgradeInfo.ddesc;

                if (upgradeInfo.order !== undefined) {
                    upgrade.order = upgradeInfo.order;
                }

                // don't override unlocked - vanilla handles it, checkAndUnlockOrderUpgrades checks unlockCondition

                // Add required functions for CPS-scaling upgrades
                upgrade.isUnlocked = function() { return this.unlockCondition ? this.unlockCondition() : true; };
                upgrade.isBought = function() { return this.bought > 0; };

                // Add to upgrade pools if they exist
                if (Game.UpgradesByPool && Game.UpgradesByPool['custom']) {
                    Game.UpgradesByPool['custom'].push(upgrade);
                }

                // Add source text
                addSourceText(upgrade);

                // handled everything for CPS-scaling upgrades, return early
                return;
            } else {
                // Process icon to convert string sprite sheet names to URLs
                var processedIcon = processIcon(upgradeInfo.icon);
                // Create upgrade normally for non-CPS-scaling upgrades
                var upgrade = new Game.Upgrade(upgradeInfo.name, upgradeInfo.ddesc, upgradeInfo.price, processedIcon);
            }

            upgrade.pool = upgradeInfo.pool || '';

            // order if provided (same pattern as achievements)
            if (upgradeInfo.order !== undefined) {
                upgrade.order = upgradeInfo.order;
            }

            // Explicitly set both description properties to ensure they're correct
            upgrade.desc = upgradeInfo.desc;
            upgrade.ddesc = upgradeInfo.ddesc;

            // For non-CPS-scaling upgrades, explicitly set the price
            if (!(upgradeInfo.name === 'Order of the Golden Crumb' || upgradeInfo.name === 'Order of the Impossible Batch' ||
                  upgradeInfo.name === 'Order of the Shining Spoon' || upgradeInfo.name === 'Order of the Cookie Eclipse' ||
                  upgradeInfo.name === 'Order of the Enchanted Whisk' || upgradeInfo.name === 'Order of the Eternal Cookie')) {
                upgrade.price = upgradeInfo.price;
                upgrade.basePrice = upgradeInfo.price;
            }

            if (upgradeInfo.unlockCondition) {
                upgrade.unlockCondition = upgradeInfo.unlockCondition;
            }

            // Add required functions that Cookie Clicker expects
            upgrade.canBuy = function() {
                var hasEnoughMoney = Game.cookies >= this.getPrice();
                var isUnlocked = this.unlockCondition ? this.unlockCondition() : true;
                return isUnlocked && hasEnoughMoney && !this.bought;
            };

            upgrade.isVaulted = function() { return false; };
            upgrade.isUnlocked = function() { return this.unlockCondition ? this.unlockCondition() : true; };
            upgrade.isBought = function() { return this.bought > 0; };

            // Apply tier label
            if (upgradeInfo.building && upgradeInfo.threshold !== undefined) {
                addJNETierLabel(upgrade, upgradeInfo.threshold, 800);
            }
            if (upgradeInfo.pool === 'kitten' && upgradeInfo.threshold !== undefined) {
                addJNETierLabel(upgrade, upgradeInfo.threshold, 550);
            }

            // Start all upgrades as locked - our checkAndUnlockOrderUpgrades function will manage unlock state
            upgrade.unlocked = 0;

            // Add to upgrade pools if they exist
            if (Game.UpgradesByPool) {
                if (Game.UpgradesByPool['custom']) {
                    Game.UpgradesByPool['custom'].push(upgrade);
                }
            }

            // Force the upgrade to be recognized by the vanilla game
            if (Game.Upgrades && !Game.Upgrades[upgrade.name]) {
                Game.Upgrades[upgrade.name] = upgrade;
            }

            // Add source text to all generic upgrades (including Order upgrades)
            addSourceText(upgrade);

        } catch (e) {
            console.error('Error creating generic upgrade:', upgradeInfo.name, e);
        }
    }

    // Create kitten upgrade
    function createKittenUpgrade(upgradeInfo) {
        if (!validateUpgradeData(upgradeInfo, ['kitten'], 'kitten')) {
            return;
        }

        // reuse existing upgrade object
        if (Game.Upgrades && Game.Upgrades[upgradeInfo.name]) {
            var _existing = Game.Upgrades[upgradeInfo.name];
            if (Game.UpgradesByPool) {
                if (!Array.isArray(Game.UpgradesByPool['kitten'])) Game.UpgradesByPool['kitten'] = [];
                if (Game.UpgradesByPool['kitten'].indexOf(_existing) === -1) {
                    Game.UpgradesByPool['kitten'].push(_existing);
                }
            }
            return;
        }

        var processedIcon = processIcon(upgradeInfo.icon);
        var finalIcon = processedIcon;
        if (Array.isArray(processedIcon) && processedIcon.length === 2) {
            finalIcon = JNE.icon(processedIcon[0], processedIcon[1], 'custom');
        }

        new Game.Upgrade(upgradeInfo.name, upgradeInfo.ddesc, upgradeInfo.price, finalIcon);

        // Vanilla kittens sit in the default pool so permanent slots can see them
        var kittenPool = (upgradeInfo.pool === 'kitten') ? '' : (upgradeInfo.pool || '');
        Game.last.pool = kittenPool;
        Game.last.kitten = upgradeInfo.kitten;
        Game.last.order = upgradeInfo.order;
        Game.last.unlocked = 0;

        if (upgradeInfo.unlockCondition) {
            Game.last.unlockCondition = upgradeInfo.unlockCondition;
        }

        Game.last.canBuy = function() {
            var actualPrice = this.getPrice ? this.getPrice() : this.price;
            return this.unlocked && !this.bought && Game.cookies >= actualPrice;
        };

        // Apply tier label
        if (upgradeInfo.pool === 'kitten' && upgradeInfo.threshold !== undefined) {
            addJNETierLabel(Game.last, upgradeInfo.threshold, 550);
        }

        registerUpgrade(upgradeInfo, 'kitten', { kitten: upgradeInfo.kitten });
        Game.last.price = upgradeInfo.price;

    // Emit event for any integrations
    if (Game.emit) {
        Game.emit('upgradeCreated', { upgrade: Game.Upgrades[upgradeInfo.name], type: 'kitten' });
    }
  }

    function configureUpgradeAfterCreation(upgrade, upgradeInfo) {
            upgrade.canBuy = function() {
                var actualPrice = this.getPrice ? this.getPrice() : this.price;
                return this.unlocked && !this.bought && Game.cookies >= actualPrice;
            };

            upgrade.desc = upgradeInfo.desc;
            upgrade.ddesc = upgradeInfo.ddesc;

            if (upgradeInfo.order !== undefined) {
                upgrade.order = upgradeInfo.order;
            }

            if (upgradeInfo.require) {
                upgrade.require = upgradeInfo.require;

                upgrade.unlocked = 0;

                // Create the unlockCondition function that will control when it unlocks
                upgrade.unlockCondition = function() {
                    // Butter biscuit special case: once unlocked, stay unlocked
                    if (this.unlocked && upgradeInfo.require.startsWith('butterBiscuit')) {
                        return true;
                    }

                    var result = false;

                    // Check if it's an upgrade requirement first (more specific)
                    if (Game.Upgrades[upgradeInfo.require]) {
                        // It's an upgrade requirement - check if owned
                        result = Game.Has(upgradeInfo.require);
                    } else if (Game.Achievements[upgradeInfo.require]) {
                        // It's an achievement requirement - check if won
                        result = Game.Achievements[upgradeInfo.require].won;
                    } else {
                        // Check if game is ready before evaluating custom requirements
                        if (!Game.ready || !Game.Objects || Object.keys(Game.Objects).length === 0) {
                            return false;
                        }

                        // Create a temporary requirement function to test this requirement
                        var tempRequirement = createRequirementFunction(upgradeInfo.require);
                        if (tempRequirement) {
                            result = tempRequirement();
                        } else {
                            result = Game.Has(upgradeInfo.require);
                        }
                    }

                    return result;
                };

                // Start cookie upgrades as locked - our checkAndUnlockOrderUpgrades function will manage unlock state
                upgrade.unlocked = 0;

                //  Also override the canBuy function to ensure it respects the requirement
                // This provides an additional layer of protection
                upgrade.canBuy = function() {
                    // ALWAYS check the requirement first - if not met, can't buy
                    if (this.unlockCondition && !this.unlockCondition()) {
                        return false; // Can't buy if requirement not met
                    }

                    // Only if requirement is met, check other conditions
                    var actualPrice = this.getPrice ? this.getPrice() : this.price;
                    var canBuyResult = !this.bought && Game.cookies >= actualPrice;

                    return canBuyResult;
                };
            }

        if (upgradeInfo.isBoxUpgrade) {
            upgrade.isBoxUpgrade = true;

            // Use the constant Box icon coordinates
            var requireText = '<div style="font-size:80%;text-align:center;">From ' + boxTinyIcon(34, 4) + ' Box of improved cookies</div>';
                    var modName = Game.JNE && Game.JNE.modName ? Game.JNE.modName : 'Just Natural Expansion';
                    var modSourceText = '<div style="font-size:80%;text-align:center;margin-top:2px;">Part of <span style="margin: 0 4px;">' + tinyIcon(modIcon) + '</span> ' + modName + '</div>';
                    var combinedText = requireText + '<div style="height:2px;"></div>' + modSourceText + '<div class="line"></div>';

                    upgrade.ddesc = combinedText + upgradeInfo.ddesc;
                    upgrade.desc = combinedText + upgradeInfo.desc;
                } else {
                    addSourceText(upgrade);
        }
    }

    // Create cookie upgrade
    function createCookieUpgrade(upgradeInfo) {
        // Validate that this is actually a cookie upgrade
        if (!upgradeInfo || upgradeInfo.pool !== 'cookie') {
            console.error('Non-cookie upgrade misrouted to createCookieUpgrade:', upgradeInfo ? upgradeInfo.name : 'undefined', upgradeInfo ? upgradeInfo.pool : 'undefined');
            return;
        }

        if (!validateUpgradeData(upgradeInfo, ['power'], 'cookie')) {
            return;
        }

        // Guard: reuse existing object
        if (Game.Upgrades && Game.Upgrades[upgradeInfo.name]) {
            var _existing = Game.Upgrades[upgradeInfo.name];
            if (Array.isArray(Game.cookieUpgrades) && Game.cookieUpgrades.indexOf(_existing) === -1) {
                Game.cookieUpgrades.push(_existing);
            }
            if (Game.UpgradesByPool && Array.isArray(Game.UpgradesByPool['cookie']) &&
                Game.UpgradesByPool['cookie'].indexOf(_existing) === -1) {
                Game.UpgradesByPool['cookie'].push(_existing);
            }
            return;
        }

        try {
            if (debugMode && Game) {
                var cookiePoolMatches = 0;
                if (Array.isArray(Game.cookieUpgrades)) {
                    for (var c = 0; c < Game.cookieUpgrades.length; c++) {
                        var existingCookie = Game.cookieUpgrades[c];
                        if (existingCookie && existingCookie.name === upgradeInfo.name) {
                            cookiePoolMatches++;
                        }
                    }
                }
                debugLog('createCookieUpgrade_start', upgradeInfo.name, 'hasUpgrade=', Game.Upgrades && Game.Upgrades[upgradeInfo.name] ? 1 : 0, 'cookiePoolMatches=', cookiePoolMatches);
            }

            var processedIcon = processIcon(upgradeInfo.icon);

            // Create cookie upgrades using direct Game.Upgrade constructor - This avoids CCSE dependency issues
            var upgrade = new Game.Upgrade(upgradeInfo.name, upgradeInfo.desc, upgradeInfo.price, processedIcon);
            if (!upgrade) {
                throw new Error('Failed to create cookie upgrade: ' + upgradeInfo.name);
            }

            // properties that Game.NewUpgradeCookie would have set
            upgrade.power = upgradeInfo.power || 0;
            upgrade.require = upgradeInfo.require || '';
            upgrade.pool = upgradeInfo.pool || 'cookie';

            // skip config for Box upgrades - vanilla require field handles them
            if (!upgradeInfo.isBoxUpgrade) {
                configureUpgradeAfterCreation(upgrade, upgradeInfo);

            } else {
                // For Box upgrades, set the isBoxUpgrade property and apply source text
                upgrade.isBoxUpgrade = true;
                if (upgradeInfo.order !== undefined) upgrade.order = upgradeInfo.order;

                // Create custom unlockCondition that checks if Box upgrade is actually OWNED (not just unlocked)
                upgrade.unlockCondition = function() {
                    var boxUpgrade = Game.Upgrades['Box of improved cookies'];
                    if (!boxUpgrade || boxUpgrade.bought <= 0) {
                        return false; // Box upgrade must be bought
                    }

                    // actual purchase price (accounts for discounts and modifiers)
                    var actualPrice = this.getPrice ? this.getPrice() : this.price;

                    // Check the price requirement (cookies baked) - unlock at 1/2 the actual purchase price
                    var cookiesBaked = Game.cookiesEarned || 0;
                    return cookiesBaked >= (actualPrice / 2);
                };

                var requireText = '<div style="font-size:80%;text-align:center;">From ' + boxTinyIcon(34, 4) + ' Box of improved cookies</div>';
                var modName = Game.JNE && Game.JNE.modName ? Game.JNE.modName : 'Just Natural Expansion';
                var modSourceText = '<div style="font-size:80%;text-align:center;margin-top:2px;">Part of <span style="margin: 0 4px;">' + tinyIcon(modIcon) + '</span> ' + modName + '</div>';
                var combinedText = requireText + '<div style="height:2px;"></div>' + modSourceText + '<div class="line"></div>';
                upgrade.ddesc = combinedText + upgradeInfo.ddesc;
                upgrade.desc = combinedText + upgradeInfo.ddesc;
            }

            upgrade.jneIsCookie = true;

            if (Array.isArray(Game.cookieUpgrades)) {
                if (Game.cookieUpgrades.indexOf(upgrade) === -1) {
                    Game.cookieUpgrades.push(upgrade);
                }
            }

            if (Game.UpgradesByPool) {
                if (!Array.isArray(Game.UpgradesByPool['cookie'])) {
                    Game.UpgradesByPool['cookie'] = [];
                }
                if (Game.UpgradesByPool['cookie'].indexOf(upgrade) === -1) {
                    Game.UpgradesByPool['cookie'].push(upgrade);
                }
            }

            if (debugMode && Game) {
                var postMatches = 0;
                if (Array.isArray(Game.cookieUpgrades)) {
                    for (var m = 0; m < Game.cookieUpgrades.length; m++) {
                        var postEntry = Game.cookieUpgrades[m];
                        if (postEntry && postEntry.name === upgradeInfo.name) {
                            postMatches++;
                        }
                    }
                }
                debugLog('createCookieUpgrade_end', upgradeInfo.name, 'hasUpgrade=', Game.Upgrades && Game.Upgrades[upgradeInfo.name] ? 1 : 0, 'cookiePoolMatches=', postMatches);
            }

        } catch (e) {
            console.error('Error creating cookie upgrade:', upgradeInfo.name, e);
        }
    }

    // Create building upgrade (refactored)
    function createBuildingUpgrade(upgradeInfo) {
        if (!validateUpgradeData(upgradeInfo, [], 'building')) {
            return;
        }

        try {
            // Add default effect and pool for discount upgrades
            if (upgradeInfo.type === 'discount') {
                if (!upgradeInfo.pool) {
                    upgradeInfo.pool = '';
                }
            }

            // Process icon to convert string sprite sheet names to URLs
            var processedIcon = processIcon(upgradeInfo.icon);

            // Guard: reuse existing upgrade object instead of calling new Game.Upgrade().
            if (Game.Upgrades && Game.Upgrades[upgradeInfo.name]) {
                return;
            }

            // Create upgrade using Game.Upgrade constructor
            var upgrade = new Game.Upgrade(upgradeInfo.name, upgradeInfo.ddesc, upgradeInfo.price, processedIcon);
            if (!upgrade) {
                return;
            }

            Game.last.pool = upgradeInfo.pool;

            // order if provided (same pattern as achievements)
            if (upgradeInfo.order !== undefined) {
                Game.last.order = upgradeInfo.order;
            }

            if (upgradeInfo.unlockCondition) {
                Game.last.unlockCondition = upgradeInfo.unlockCondition;
                // Force the upgrade to be locked initially
                Game.last.unlocked = 0;
            }

            Game.last.canBuy = function() {
                // Check discounted price (uses getPrice when available)
                var actualPrice = this.getPrice ? this.getPrice() : this.price;
                var isUnlocked = this.unlocked;
                return isUnlocked && !this.bought && Game.cookies >= actualPrice;
            };

            // Register the upgrade with custom properties
            registerUpgrade(upgradeInfo, 'building', {
                price: upgradeInfo.price,
                icon: processedIcon,
                pool: upgradeInfo.pool
            });

            if (Game.last) {
                Game.last.price = upgradeInfo.price;
            }

            // For discount upgrades, add buyFunction to refresh store after purchase
            if (upgradeInfo.type === 'discount' && Game.last) {
                Game.last.buyFunction = function() {
                    Game.storeToRefresh = 1;
                    Game.upgradesToRebuild = 1;
                };
            }

            // Apply tier label
            if (Game.last && upgradeInfo.threshold !== undefined) {
                addJNETierLabel(Game.last, upgradeInfo.threshold, 800);
            }
        } catch (e) {
            console.error('Error creating building upgrade:', upgradeInfo.name, e);
        }

        // Emit event for any integrations
        if (Game.emit) {
            Game.emit('upgradeCreated', { upgrade: Game.Upgrades[upgradeInfo.name], type: 'building' });
        }
    }

    // Check upgrade unlock conditions
    function checkUpgradeUnlockConditions() {

        // Only run this check occasionally to prevent flickering
        if (checkUpgradeUnlockConditions.lastRun &&
            (Date.now() - checkUpgradeUnlockConditions.lastRun) < 1000) {
            return; // Skip if run too recently
        }
        checkUpgradeUnlockConditions.lastRun = Date.now();

        // Track if any upgrades changed unlock status to trigger UI refresh
        var uiNeedsRefresh = false;
        var unlockChanges = [];

        // Normal unlock condition checking (when debug mode is off)
        for (var i = 0; i < upgradeData.generic.length; i++) {
            var genericInfo = upgradeData.generic[i];
            var genericUpgrade = Game.Upgrades ? Game.Upgrades[genericInfo.name] : null;
            if (!genericUpgrade) {
                continue;
            }

            var genericShouldUnlock = false;
            try {
                if (typeof genericUpgrade.unlockCondition === 'function') {
                    genericShouldUnlock = !!genericUpgrade.unlockCondition();
                } else if (typeof genericInfo.unlockCondition === 'function') {
                    genericShouldUnlock = !!genericInfo.unlockCondition();
                }
            } catch (genericError) {
                genericShouldUnlock = false;
            }

            if (applyUnlockState(genericInfo.name, genericShouldUnlock, unlockChanges, 'generic')) {
                uiNeedsRefresh = true;
            }
        }

        // Check kitten upgrade unlock conditions (silent - only unlock if needed)
        for (var k = 0; k < upgradeData.kitten.length; k++) {
            var kittenInfo = upgradeData.kitten[k];
            var kittenUpgrade = Game.Upgrades ? Game.Upgrades[kittenInfo.name] : null;
            if (!kittenUpgrade) {
                continue;
            }

            var kittenShouldUnlock = false;
            try {
                if (typeof kittenUpgrade.unlockCondition === 'function') {
                    kittenShouldUnlock = !!kittenUpgrade.unlockCondition();
                } else if (typeof kittenInfo.unlockCondition === 'function') {
                    kittenShouldUnlock = !!kittenInfo.unlockCondition();
                }
            } catch (kittenError) {
                kittenShouldUnlock = false;
            }

            if (applyUnlockState(kittenInfo.name, kittenShouldUnlock, unlockChanges, 'kitten')) {
                uiNeedsRefresh = true;
            }
        }

        // Check building upgrade unlock conditions
        for (var b = 0; b < upgradeData.building.length; b++) {
            var buildingInfo = upgradeData.building[b];
            var buildingUpgrade = Game.Upgrades ? Game.Upgrades[buildingInfo.name] : null;
            if (!buildingUpgrade) {
                continue;
            }

            var buildingShouldUnlock = false;
            try {
                if (typeof buildingUpgrade.unlockCondition === 'function') {
                    buildingShouldUnlock = !!buildingUpgrade.unlockCondition();
                } else if (typeof buildingInfo.unlockCondition === 'function') {
                    buildingShouldUnlock = !!buildingInfo.unlockCondition();
                }
            } catch (buildingError) {
                buildingShouldUnlock = false;
            }

            if (applyUnlockState(buildingInfo.name, buildingShouldUnlock, unlockChanges, 'building')) {
                uiNeedsRefresh = true;
            }
        }

        // Check cookie upgrade unlock conditions
        if (upgradeData.cookie && Array.isArray(upgradeData.cookie)) {
            for (var c = 0; c < upgradeData.cookie.length; c++) {
                var cookieInfo = upgradeData.cookie[c];
                var cookieUpgrade = Game.Upgrades ? Game.Upgrades[cookieInfo.name] : null;
                if (!cookieUpgrade) {
                    continue;
                }

                if (cookieInfo.require && !cookieUpgrade.unlockCondition && !cookieInfo.isBoxUpgrade) {
                    (function(requirementName) {
                        cookieUpgrade.unlocked = 0;
                        cookieUpgrade.unlockCondition = function() {
                            if (Game.Upgrades[requirementName]) {
                                return Game.Has(requirementName);
                            } else if (Game.Achievements[requirementName]) {
                                return Game.Achievements[requirementName].won;
                            }
                            return Game.Has(requirementName);
                        };
                        cookieUpgrade.canBuy = function() {
                            if (this.unlockCondition && !this.unlockCondition()) {
                                return false;
                            }
                            var actualPrice = this.getPrice ? this.getPrice() : this.price;
                            return !this.bought && Game.cookies >= actualPrice;
                        };
                    })(cookieInfo.require);
                }

                var cookieShouldUnlock = false;
                try {
                    if (typeof cookieUpgrade.unlockCondition === 'function') {
                        cookieShouldUnlock = !!cookieUpgrade.unlockCondition();
                    }
                } catch (cookieError) {
                    cookieShouldUnlock = false;
                }

                if (applyUnlockState(cookieInfo.name, cookieShouldUnlock, unlockChanges, 'cookie')) {
                    uiNeedsRefresh = true;
                }
            }
        }

        // If any upgrades changed unlock status, trigger UI refresh
        if (uiNeedsRefresh) {
            Game.storeToRefresh = 1;
            Game.upgradesToRebuild = 1;
            refreshVanillaMenu();
        }
    }

    // Check upgrades function (simple approach from upgrades.js)
    function checkUpgrades() {
        // Check unlock conditions for all upgrade types
        checkUpgradeUnlockConditions();
    }

    function ensureUpgradeProperties(upgradeName) {
        if (!Game.Upgrades[upgradeName]) return;

        var upgrade = Game.Upgrades[upgradeName];

        if (typeof upgrade.name !== 'string') upgrade.name = String(upgrade.name || '');
        if (typeof upgrade.desc !== 'string') upgrade.desc = String(upgrade.desc || '');
        if (typeof upgrade.ddesc !== 'string') upgrade.ddesc = String(upgrade.ddesc || '');
        if (typeof upgrade.nameIn !== 'string') upgrade.nameIn = String(upgrade.nameIn || upgrade.name || '');
        if (typeof upgrade.descIn !== 'string') upgrade.descIn = String(upgrade.descIn || upgrade.desc || '');
        if (typeof upgrade.ddescIn !== 'string') upgrade.ddescIn = String(upgrade.ddescIn || upgrade.ddesc || '');
        if (typeof upgrade.pool !== 'string') upgrade.pool = String(upgrade.pool || 'cookie');
        if (typeof upgrade.id !== 'string') upgrade.id = String(upgrade.id || upgrade.name || '');
        if (typeof upgrade.order !== 'number') upgrade.order = Number(upgrade.order || 0);
        if (typeof upgrade.power !== 'number') upgrade.power = Number(upgrade.power || 0);
        if (typeof upgrade.price !== 'number') upgrade.price = Number(upgrade.price || 0);
        if (typeof upgrade.bought !== 'number') upgrade.bought = Number(upgrade.bought || 0);
        if (typeof upgrade.unlocked !== 'number') upgrade.unlocked = Number(upgrade.unlocked || 0);
        if (typeof upgrade.vanilla !== 'number') upgrade.vanilla = Number(upgrade.vanilla || 0);

        if (!Array.isArray(upgrade.icon)) upgrade.icon = [0, 0];

        // Handle cookie-specific properties
        if (upgrade.pool === 'cookie') {
            // CCSE cookie upgrade tooltip system
            upgrade.getCookieTooltip = function() {
                var base = this.ddesc || this.desc || '';
                if (this.power && this.power > 0) {
                    base += ' <span class="upgrade-effect">(+' + this.power + '%)</span>';
                }
                return base;
            };

            upgrade.getTooltip = upgrade.getCookieTooltip;
            upgrade.tooltipFunc = upgrade.getCookieTooltip;
        }
    }

    // Save function for upgrades
    function saveUpgradesData() {
        const modData = {
            version: modVersion,

            upgrades: {}
        };

        // save purchase state of each custom upgrade (include even if currently removed)
        var modUpgradeNames = getModUpgradeNames();

        modUpgradeNames.forEach(name => {
            // save bought state even for disabled upgrades so they remember across toggles
            var boughtState = 0;
            if (Game.Upgrades[name]) {
                boughtState = Game.Upgrades[name].bought || 0;
            } else if (modSaveData && modSaveData.upgrades && modSaveData.upgrades[name]) {
                // If upgrade is not in Game.Upgrades (disabled), use saved state
                boughtState = modSaveData.upgrades[name].bought || 0;
            }
            modData.upgrades[name] = { bought: boughtState };
            if (Game.Upgrades[name] && Game.Upgrades[name]._coupon) modData.upgrades[name].unlocked = Game.Upgrades[name].unlocked ? 1 : 0;
        });

        // Convert to JSON string for saving
        const saveString = JSON.stringify(modData);
        return saveString;
    }

    // Save function for achievements
    function saveAchievementsData() {
        // Create the data structure to save
        const modData = {
            version: modVersion,

            achievements: {},
            currentRunMaxCombinedTotal: currentRunData.maxCombinedTotal || 0,
            // Save granular control settings
            shadowAchievementMode: shadowAchievementMode,
            enableCookieUpgrades: !!modSettings.enableCookieUpgrades,
            enableBuildingUpgrades: !!modSettings.enableBuildingUpgrades,
            enableKittenUpgrades: !!modSettings.enableKittenUpgrades
        };

        if (!achievementsCreated) {
            if (modSaveData && modSaveData.achievements) {
                modData.achievements = modSaveData.achievements;
            }
            return JSON.stringify(modData);
        }

        // NEVER persist zeroed values.
        var snapAch = (accomplishmintActive && accomplishmintSnapshot) ? accomplishmintSnapshot.achievements : null;

        // Save the won state of each of our custom achievements
        modAchievementNames.forEach(name => {
            var ach = Game.Achievements[name];
            if (!ach) {
                // achievement may have been renamed to '[DISABLED]', fall back to that so won state isn't lost
                ach = Game.Achievements[name + ' [DISABLED]'];
            }
            if (ach) {
                var wonState;
                if (snapAch && snapAch[name] !== undefined) {
                    // Challenge active: use the pre-challenge snapshot as source of truth
                    wonState = snapAch[name] ? 1 : 0;
                } else {
                    // _savedWonStatus captures the pre-disable won state for hidden entries
                    wonState = ach._savedWonStatus ? 1 : (ach.won || 0);
                }
                modData.achievements[name] = {
                    won: wonState
                };
            } else if (modSaveData && modSaveData.achievements && modSaveData.achievements[name]) {
                // back to the last known state rather than silently dropping it.
                modData.achievements[name] = { won: modSaveData.achievements[name].won || 0 };
            }
        });

        // Convert to JSON string for saving
        const saveString = JSON.stringify(modData);
        return saveString;
    }

    function showInitialChoicePrompt(attempt) {
        attempt = attempt || 0;
        if (Game.Prompt) {
            Game.Prompt(
                '<id InitialChoice><h3>Welcome to ' + modName + '!</h3><div class="block">' +
                tinyIcon(modIcon) + '<div class="line"></div>' +
                'Do you want to install in Competition or Full Experience Mode<br><br>' +
                '<div style="text-align: left;">' +
                '<b>Competition:</b> Achievements are Shadow Achievements and don\'t award milk, no new upgrades are added, Gameplay is not changed. Safe for competitive play, if not a bit boring.<br><br>' +
                '<b>Full Experience:</b> Achievements award milk. New upgrades, items, and gameplay features are added. Your CpS may change.' +
                '</div><br><br>' +
                'These settings can be changed at any time in the Options Menu.</div>',
                [
                    ['Competition', 'Game.ClosePrompt(); showInitialChoiceLeaderboard();', 'float:left'],
                    ['Full Experience', 'Game.ClosePrompt(); showInitialChoiceFullMod();', 'float:right']
                ]
            );
        } else {
            if (attempt < 40) {
                setTimeout(function() {
                    showInitialChoicePrompt(attempt + 1);
                }, 250);
            } else {
                // Fallback if Game.Prompt is still not available after retries
                console.warn('Game.Prompt not available, using default leaderboard mode');
                shadowAchievementMode = true;
                modSettings.enableCookieUpgrades = false;
                modSettings.enableBuildingUpgrades = false;
                modSettings.enableKittenUpgrades = false;
                modSettings.enableMinigames = false;
                modSettings.enableHeavenlyUpgrades = false;
                modSettings.enableExtraSeasons = false;
                if (!Game.JNE) Game.JNE = {};
                Game.JNE.enableMinigames = false;
                Game.JNE.enableJSMiniGame = false;
                Game.JNE.enableDownlineMinigame = false;
                Game.JNE.enablePotionsMinigame = false;
                Game.JNE.enableExtraSeasons = false;
                syncTerminalMinigameButtonWithSetting();
                modSettings.hasMadeInitialChoice = true;
                continueModInitialization();
            }
        }
    }

    window.showInitialChoiceLeaderboard = function() {
        // User chose Leaderboard Mode
        shadowAchievementMode = true;

        modSettings.shadowAchievements = true;
        modSettings.enableCookieUpgrades = false;
        modSettings.enableBuildingUpgrades = false;
        modSettings.enableKittenUpgrades = false;
        modSettings.enableMinigames = false;
        modSettings.enableHeavenlyUpgrades = false;
        modSettings.enableExtraSeasons = false;
        if (!Game.JNE) Game.JNE = {};
        Game.JNE.enableMinigames = false;
        Game.JNE.enableJSMiniGame = false;
        Game.JNE.enableDownlineMinigame = false;
        Game.JNE.enablePotionsMinigame = false;
        Game.JNE.enableExtraSeasons = false;
        syncTerminalMinigameButtonWithSetting();
        modSettings.hasMadeInitialChoice = true;

        // Save the choice
        if (Game.Write) {
            debugLog('checkAndShowInitialChoice: performing Game.Write');
            Game.Write();
        }

        // Continue with mod initialization
        continueModInitialization();
    };

    window.showInitialChoiceFullMod = function() {
        // User chose Full Mod Mode
        shadowAchievementMode = false;

        modSettings.shadowAchievements = false;
        modSettings.enableCookieUpgrades = true;
        modSettings.enableBuildingUpgrades = true;
        modSettings.enableKittenUpgrades = true;
        modSettings.enableMinigames = true;
        modSettings.enableHeavenlyUpgrades = true;
        modSettings.enableExtraSeasons = true;
        if (!Game.JNE) Game.JNE = {};
        Game.JNE.enableMinigames = true;
        Game.JNE.enableJSMiniGame = true;
        Game.JNE.enableDownlineMinigame = true;
        Game.JNE.enablePotionsMinigame = true;
        Game.JNE.enableExtraSeasons = true;
        syncTerminalMinigameButtonWithSetting();
        modSettings.hasMadeInitialChoice = true;

        // Save the choice
        if (Game.Write) {
            debugLog('applySettingChange: performing Game.Write');
            Game.Write();
        }

        // Continue with mod initialization
        continueModInitialization();
    };

    // called after save data loads
    function checkAndShowInitialChoice() {
        if (debugMode) {
            console.log('Just Natural Expansion: Checking initial choice. hasMadeInitialChoice =', modSettings.hasMadeInitialChoice);
        }

        // Check if this is the first time the mod is loaded (no saved choice)
        if (!modSettings.hasMadeInitialChoice) {
            // Show the initial choice prompt
            showInitialChoicePrompt();
        } else {
            // User has already made their choice, continue with normal initialization
            continueModInitialization();
        }
    }

    function loadSettingsFromSaveData() {
        if (modSaveData && modSaveData.settings) {
            // Load settings from save data
            if (modSaveData.settings.enableCookieUpgrades !== undefined) {
                modSettings.enableCookieUpgrades = modSaveData.settings.enableCookieUpgrades;
            }
            if (modSaveData.settings.enableBuildingUpgrades !== undefined) {
                modSettings.enableBuildingUpgrades = modSaveData.settings.enableBuildingUpgrades;
            }
            if (modSaveData.settings.enableKittenUpgrades !== undefined) {
                modSettings.enableKittenUpgrades = modSaveData.settings.enableKittenUpgrades;
            }
            if (modSaveData.settings.enableMinigames !== undefined) {
                modSettings.enableMinigames = modSaveData.settings.enableMinigames;
            } else if (modSaveData.settings.enableJSMiniGame !== undefined || modSaveData.settings.enableDownlineMinigame !== undefined) {
                // pre-0.6.7 save format, safe to remove after June 2027: migrate old individual minigame settings
                var jsEnabled = modSaveData.settings.enableJSMiniGame || false;
                var downlineEnabled = modSaveData.settings.enableDownlineMinigame || false;
                modSettings.enableMinigames = jsEnabled || downlineEnabled;
            }
            if (modSaveData.settings.enableCookieAge !== undefined) {
                modSettings.enableCookieAge = modSaveData.settings.enableCookieAge;
                // Mark that this was loaded from save data
                if (!Game.JNE) Game.JNE = {};
                Game.JNE.enableCookieAgeFromSave = true;
            }
            if (modSaveData.settings.cookieAgeProgress !== undefined) {
                cookieAgeProgress = modSaveData.settings.cookieAgeProgress;
                modSettings.cookieAgeProgress = modSaveData.settings.cookieAgeProgress;
            }
            if (modSaveData.settings.shadowAchievements !== undefined) {
                shadowAchievementMode = modSaveData.settings.shadowAchievements;
                modSettings.shadowAchievements = modSaveData.settings.shadowAchievements;
            }

            // Load hasMadeInitialChoice setting
            if (modSaveData.settings.hasMadeInitialChoice !== undefined) {
                modSettings.hasMadeInitialChoice = modSaveData.settings.hasMadeInitialChoice;
            }
            if (modSaveData.settings.permanentSlotBackup) {
                modSettings.permanentSlotBackup = Object.assign({}, modSaveData.settings.permanentSlotBackup);
                modPermanentSlotBackup = Object.assign({}, modSettings.permanentSlotBackup);
            }
            if (modSaveData.settings.cpsDisplayUnit !== undefined) {
                modSettings.cpsDisplayUnit = modSaveData.settings.cpsDisplayUnit;
            }
            if (modSaveData.settings.enableExtraSeasons !== undefined) {
                modSettings.enableExtraSeasons = modSaveData.settings.enableExtraSeasons;
            }
            if (modSaveData.settings.megaClickPopups !== undefined) {
                modSettings.megaClickPopups = modSaveData.settings.megaClickPopups;
            }
            if (modSaveData.settings.clonesHighContrast !== undefined) {
                modSettings.clonesHighContrast = !!modSaveData.settings.clonesHighContrast;
            }
            window.applyClonesHighContrast();
            if (modSaveData.settings.enableExtraStatItems !== undefined) {
                modSettings.enableExtraStatItems = modSaveData.settings.enableExtraStatItems;
            }
                    } else {
                        // No save data - keep defaults (all disabled) for first-run experience
                        // The first-run prompt will set the correct values after user choice
                        modSettings.enableCookieUpgrades = !!modSettings.enableCookieUpgrades;
                        modSettings.enableBuildingUpgrades = !!modSettings.enableBuildingUpgrades;
                        modSettings.enableKittenUpgrades = !!modSettings.enableKittenUpgrades;
                        modSettings.enableMinigames = !!modSettings.enableMinigames;
                        modSettings.enableCookieAge = !!modSettings.enableCookieAge;
                        modSettings.cookieAgeProgress = cookieAgeProgress;
                        modSettings.shadowAchievements = shadowAchievementMode;

                        // Mark that this was NOT loaded from save data (first run)
                        if (!Game.JNE) {
                            Game.JNE = {};
                        }
                        Game.JNE.enableCookieAgeFromSave = false;
                    }
    }

    // mark every achievement the save recorded as won, plus renamed ones; tolerates malformed entries
    function restoreSavedAchievements(saved) {
        var won = function(n) { return !!(saved[n] && saved[n].won > 0); };
        var restored = 0, aliased = 0;
        (modAchievementNames || []).forEach(function(n) { if (won(n)) { markAchievementWonFromSave(n); restored++; } });
        // Check for aliased achievements (renamed achievements)
        Object.keys(saved).forEach(function(n) {
            var alias = achievementAliases[n];
            if (alias && won(n) && Game.Achievements[alias]) { markAchievementWonFromSave(alias); aliased++; }
        });
        debugLog('restoreSavedAchievements: restored', restored, 'achievements and', aliased, 'aliased achievements');
    }

    function isParsableSave(str) {
        try { JSON.parse(str); return true; } catch (e) { return false; }
    }

    function showLoadFailedAlert(kind, length) {
        var body, buttons = ['Okay'];
        if (kind === 'paste') {
            body = 'The <b>' + modName + '</b> part of the pasted save could not be read. It looks <b>cut off</b>, which usually happens when a save is pasted through something with a length limit, such as an Excel cell (32,767 characters).<br><br>It was <b>ignored</b>: your current ' + modName + ' progress is unchanged and keeps saving. Use <b>Options &rarr; Export save &rarr; Save to file</b> and load that file instead of pasting.';
        } else if (kind === 'unreadable') {
            body = 'The <b>' + modName + '</b> part of your save could not be read. It looks <b>cut off</b> (' + length + ' characters), which usually happens when a save is pasted through something with a length limit, such as an Excel cell (32,767 characters).<br><br>Your mod data has <b>not</b> been overwritten, but nothing from ' + modName + ' will be saved this session. Use <b>Options &rarr; Export save &rarr; Save to file</b> and load that file next time instead of pasting, or import a complete backup.';
            buttons = [['Discard broken mod data', 'Game.JNE.confirmDiscardFailedModSave();'], 'Okay'];
        } else {
            body = 'Something went wrong while loading the <b>' + modName + '</b> part of your save.<br><br>Your mod data has <b>not</b> been overwritten, but nothing from ' + modName + ' will be saved this session. Reload the game to try again, and please report this if it keeps happening (details are in the browser console).';
        }
        setTimeout(function() {
            try {
                if (typeof Game.Prompt !== 'function') throw new Error('no Game.Prompt');
                Game.Prompt('<id JNELoadFailed><h3>Mod save could not be loaded</h3><div class="block">' + body + '</div>', buttons);
            } catch (e) {
                try { new Game.Note(modName + ' load error', body.replace(/<[^>]*>/g, ' '), modIcon, 64800); } catch (e2) {}
            }
        }, 2000);
    }

    Game.JNE.confirmDiscardFailedModSave = function() {
        Game.Prompt('<id JNEDiscardModSave><h3>Discard mod data?</h3><div class="block">This erases the unreadable mod data stored with your save. Achievements, upgrades and minigame progress that were only in it cannot be recovered.</div>', [['Discard', 'Game.JNE.discardFailedModSave();Game.ClosePrompt();'], 'Cancel']);
    };
    Game.JNE.discardFailedModSave = function() {
        if (loadFailedSave === null) return;
        loadFailedSave = null;
        debugLog('discardFailedModSave: broken mod data discarded by the player');
    };

    // load() threw part-way through. Falling back to empty defaults would let the next save write them over the
    // player's data, so keep the parsed save as the source of truth, put back what it holds, and freeze the mod
    // save until a clean load or a hard reset. continueModInitialization restores lifetime + tracking from it.
    function recoverFromFailedLoad(str, data, minigamesApplied, unreadable) {
        loadFailedSave = String(str);
        modSaveData = data || { upgrades: {} };
        [
            function() { if (data && !minigamesApplied) applyMinigameSaves(data); },
            function() { // load zeroes upgrade purchases before restoring them
                var ups = (data && data.upgrades) || {};
                for (var name in ups) if (Game.Upgrades[name]) Game.Upgrades[name].bought = (ups[name] && ups[name].bought) || 0;
                recalculateUpgradesOwned();
            },
            function() { // load zeroes achievements first, and initAchievements skips ones that already exist
                restoreSavedAchievements((data && data.achievements) || {});
            },
            function() {
                var rd = data && data.lifetime && data.lifetime.seasonalReindeerData;
                if (typeof rd === 'string') seasonalReindeerData = rd;
            },
            function() { showLoadFailedAlert(unreadable ? 'unreadable' : 'error', String(str).length); }
        ].forEach(function(step) {
            try { step(); } catch (e) { errorLog('recoverFromFailedLoad: step failed:', e); }
        });
        Game.recalculateGains = 1; // the load may have thrown while CpS recalculation was paused
    }

    // for save loading only
    function continueModInitialization() {
        // only called during save loading; mod init is handled by initializeModWithSaveData() in init()
        debugLog('continueModInitialization: starting');

        // For mod installation (no save data), initialize with empty state
        // For save loading (with save data), use the save data
        if (!modSaveData) {
            modSaveData = { upgrades: {} };
        } else if (!modSaveData.upgrades) {
            modSaveData.upgrades = {};
        }

        loadSettingsFromSaveData();

        // Sync mod settings to ensure they're applied BEFORE creating upgrades
        if (modSettings.shadowAchievements !== undefined) {
            shadowAchievementMode = modSettings.shadowAchievements;
        }
        if (!Game.JNE) Game.JNE = {};
        Game.JNE.enableMinigames = !!modSettings.enableMinigames;
        Game.JNE.enableJSMiniGame = !!modSettings.enableMinigames;
        Game.JNE.enableDownlineMinigame = !!modSettings.enableMinigames;
        Game.JNE.enablePotionsMinigame = !!modSettings.enableMinigames;
        Game.JNE.enableClonesMinigame = !!modSettings.enableMinigames;
        Game.JNE.enableExtraSeasons = !!modSettings.enableExtraSeasons;
        syncTerminalMinigameButtonWithSetting();
        syncDownlineMinigameButtonWithSetting();
        syncPotionsMinigameButtonWithSetting();
        syncClonesMinigameButtonWithSetting();

        // match saved setting, skip manual side effects
        if (typeof window.applyCookieAgeChange === 'function') {
            window.applyCookieAgeChange(!!modSettings.enableCookieAge, false);
        }

        // match saved setting, skip manual side effects
        if (typeof window.applyHeavenlyUpgradesChange === 'function') {
            window.applyHeavenlyUpgradesChange(!!modSettings.enableHeavenlyUpgrades);
        }

        if (typeof window.applyExtraSeasonsChange === 'function') {
            window.applyExtraSeasonsChange(!!modSettings.enableExtraSeasons);
        }

        try {
            var _ss = modSaveData && modSaveData.seasonState;
            restoreModSeason(_ss);
            if (Game.JNE) Game.JNE.lunarZodiacLocked = (_ss && _ss.lunarZodiac) || null;
            repairLostForcedSeason();
            settleSeasonTriggers();
        } catch (_) {}

        // Restore puzzle mode active state from save data
        try {
            if (modSaveData && modSaveData.challengeMode === PUZZLE_MODE_ID) {
                registerPuzzleChallengeMode();
                Game.ascensionMode = PUZZLE_MODE_ID;
                setupPuzzleMode();
                if (modSaveData.puzzlePreRun && puzzleSnapshot) {
                    puzzleSnapshot.lifetime = modSaveData.puzzlePreRun.lifetime;
                    puzzleSnapshot.modTracking = modSaveData.puzzlePreRun.modTracking;
                }
                if (modSaveData.challengeRun) restorePuzzleSnapshot(modSaveData.challengeRun, true);
            }
            if (modSaveData && modSaveData.accomplishmintBest) accomplishmintBest = modSaveData.accomplishmintBest;
            if (modSaveData && modSaveData.challengeMode === ACCOMPLISHMINT_ID) {
                registerAccomplishmintMode();
                Game.ascensionMode = ACCOMPLISHMINT_ID;
                setupAccomplishmint();
                // Overwrite the snapshot's achievements
                if (modSaveData.accomplishmintPreSnap && accomplishmintSnapshot) {
                    accomplishmintSnapshot.achievements = modSaveData.accomplishmintPreSnap;
                }
                if (modSaveData.accomplishmintPreMinigames && accomplishmintSnapshot) accomplishmintSnapshot.minigames = modSaveData.accomplishmintPreMinigames;
                accomplishmintEndTime = modSaveData.accomplishmintEndTime;
                accomplishmintLastLumpT = modSaveData.accomplishmintLastLumpT || Date.now();
                // overlay the persisted run state so a reload resumes the run instead of restarting it
                var runSnap = modSaveData.challengeRun;
                if (runSnap) {
                    if (runSnap.lifetime) {
                        lifetimeData = Object.assign(lifetimeData, JSON.parse(JSON.stringify(runSnap.lifetime)));
                        window.JNE_lifetimeData = lifetimeData; // the injected wrath counter writes through this pointer
                    }
                    if (runSnap.modTracking) modTracking = Object.assign(modTracking, JSON.parse(JSON.stringify(runSnap.modTracking)));
                    restorePuzzleSnapshot(runSnap, true);
                    if (runSnap.counters) accompCounterIO(runSnap.counters, true);
                    initializeSessionBaselines();
                    accompClearUntil = 0; // restored run state is truth
                }
                // remark achievements won during the run so a reload can't reaward them
                accomplishmintWon = {};
                (modSaveData.accomplishmintWon || []).forEach(function(n) { accomplishmintWon[n] = true; var a = Game.Achievements[n]; if (a) a.won = 1; });
                recountOwned();
                for (var i in Game.Upgrades) { var u = Game.Upgrades[i]; if (u.kitten && !u.bought) u.unlocked = 0; }
                checkUpgradeUnlockConditions.lastRun = 0;
                checkUpgradeUnlockConditions();
                Game.upgradesToRebuild = 1;
            }
        } catch (_) {}

        // Initialize tracking variables and lifetime data from save data or defaults
        if (modSaveData) {
            debugLog('continueModInitialization: initializing from save data');

            try {
                // Restore tracking variables from save data (skipped during Accomplishmint - setup already
                // snapshotted the real values and zeroed them for the run; teardown restores them)
                if (modSaveData.modTracking && !accomplishmintActive) {
                    modTracking.shinyWrinklersPopped = modSaveData.modTracking.shinyWrinklersPopped || 0;
                    modTracking.templeSwapsTotal = modSaveData.modTracking.templeSwapsTotal || 0;
                    modTracking.soilChangesTotal = modSaveData.modTracking.soilChangesTotal || 0;
                    modTracking.godUsageTime = modSaveData.modTracking.godUsageTime || {};
                    modTracking.currentSlottedGods = modSaveData.modTracking.currentSlottedGods || {};
                    modTracking.lanternsClicked = modSaveData.modTracking.lanternsClicked || 0;
                    modTracking.turkeysCaught = modSaveData.modTracking.turkeysCaught || 0;
                    modTracking.currentZodiacStartTime = modSaveData.modTracking.currentZodiacStartTime || 0;
                    // session fish and bingo live on Game.JNE; heavenly stats (restored later) carry the same values
                    if (!Game.JNE) Game.JNE = {};
                    Game.JNE.cookieFishCaught = modSaveData.modTracking.cookieFishCaught || 0;
                    Game.JNE.bingoJackpotWins = modSaveData.modTracking.bingoJackpotWins || 0;
                    // Clear spell cast times on load to prevent save-scumming the Spell Slinger achievement
                    modTracking.spellCastTimes = [];
                    debugLog('continueModInitialization: restored tracking variables from save data');
                }

                // Restore lifetime data from save data (skipped during Accomplishmint for the same reason)
                if (modSaveData.lifetime && !accomplishmintActive) {

                    lifetimeData.reindeerClicked = modSaveData.lifetime.reindeerClicked || 0;
                    lifetimeData.stockMarketAssets = modSaveData.lifetime.stockMarketAssets || 0;
                    lifetimeData.shinyWrinklersPopped = modSaveData.lifetime.shinyWrinklersPopped || 0;
                    lifetimeData.clicklersPopped = modSaveData.lifetime.clicklersPopped || 0;
                    lifetimeData.wrathCookiesClicked = modSaveData.lifetime.wrathCookiesClicked || 0;
                    lifetimeData.totalCookieClicks = modSaveData.lifetime.totalCookieClicks || 0;
                    lifetimeData.wrinklersPopped = modSaveData.lifetime.wrinklersPopped || 0;
                    lifetimeData.elderCovenantToggles = modSaveData.lifetime.elderCovenantToggles || 0;
                    lifetimeData.pledges = modSaveData.lifetime.pledges || 0;
                    lifetimeData.cookieFishCaught = modSaveData.lifetime.cookieFishCaught || 0;
                    lifetimeData.bingoJackpotWins = modSaveData.lifetime.bingoJackpotWins || 0;
                    lifetimeData.lanternsClicked = modSaveData.lifetime.lanternsClicked || 0;
                    lifetimeData.turkeysCaught = modSaveData.lifetime.turkeysCaught || 0;
                    lifetimeData.zodiacVisited = modSaveData.lifetime.zodiacVisited || '000000000000';
                    lifetimeData.lastGardenSacrificeTime = modSaveData.lifetime.lastGardenSacrificeTime || 0;

                    // Restore god usage time
                    if (modSaveData.lifetime.godUsageTime) {
                        lifetimeData.godUsageTime = {};
                        for (var godName in modSaveData.lifetime.godUsageTime) {
                            lifetimeData.godUsageTime[godName] = modSaveData.lifetime.godUsageTime[godName] || 0;
                        }
                    }
                    debugLog('continueModInitialization: restored lifetime data from save data');
                }

            } catch (error) {
                console.warn('Error restoring save data, falling back to defaults:', error);
                debugLog('continueModInitialization: error restoring save data, using defaults');
                initializeShinyWrinklerTracking();
                initializeTempleSwapTracking();
                initializeSoilChangeTracking();
            }
        } else {
            debugLog('continueModInitialization: no save data, initializing with defaults');
            initializeSeasonalReindeerTracking();
            initializeShinyWrinklerTracking();
            initializeTempleSwapTracking();
            initializeSoilChangeTracking();
        }

        // Initialize session baselines with current game state
        initializeSessionBaselines();

        // Register all hooks with centralized system
        registerAllHooks();

        // Create achievements and other mod features
        debugLog('continueModInitialization: about to create achievements');
        debugLog('continueModInitialization: modSaveData exists:', !!modSaveData);
        if (modSaveData && modSaveData.achievements) {
            debugLog('continueModInitialization: modSaveData.achievements count:', Object.keys(modSaveData.achievements).length);
        }
        initAchievements();
        debugLog('continueModInitialization: achievements created');

        // Restore mod season state now that the season definition is registered
        try {
            var _ss = modSaveData && modSaveData.seasonState;
            var restoredSeason = restoreModSeason(_ss);
            resolveExtraSeasonsOnLoad(_ss);
            if ((restoredSeason || Game.season === 'lunarnewyear') && Game.shimmerTypes && Game.shimmerTypes['lantern']) {
                Game.shimmerTypes['lantern'].reset();
            }
            repairLostForcedSeason();
            settleSeasonTriggers();
        } catch (_) {}

        // Mark mod as initialized before applying save data
        modInitialized = true;
        debugLog('continueModInitialization: mod marked as initialized');

        // Apply Cookie Age save now that systems are initialized
        try {
            if (Game.JNE && Game.JNE.cookieAgeSavedData && window.CookieAge && window.CookieAge.applySaveData) {
                window.CookieAge.applySaveData(Game.JNE.cookieAgeSavedData);
                Game.JNE.cookieAgeSavedData = null;
            }
        } catch (_) {}

        // Apply Heavenly Upgrades save data now that systems are initialized
        try {
            if (Game.JNE && Game.JNE.heavenlyUpgradesSavedData) {
                if (Game.JNE.HeavenlyUpgrades && typeof Game.JNE.HeavenlyUpgrades.load === 'function') {
                    // Only apply if we have actual save data (not just empty object)
                    var saveData = Game.JNE.heavenlyUpgradesSavedData;
                    if (saveData && typeof saveData === 'object' && (saveData.version || saveData.upgrades || saveData.pantheon || saveData.garden)) {
                        var huFileBlock2 = Game.JNE._huFileBlock;
                        Game.JNE.HeavenlyUpgrades.load(saveData);
                        recaptureHeavenlyForRun(huFileBlock2);
                    }
                } else {
                    // Module not loaded yet - preserve data for later
                }
            }
        } catch (e) {
            errorLog('Failed to apply Heavenly Upgrades save data:', e);
        }

        debugLog('continueModInitialization: save data applied during initialization');

        // custom building multipliers, after game is fully loaded
        setTimeout(setupBuildingUpgradeMultipliers, 2000);

        // Initialize menu system
        injectMenus();

        // Emit mod initialization event for any integrations
        setTimeout(function() {

            // Emit mod initialization event for any integrations
            if (Game.emit) {
                Game.emit('modInitialized', { modName: modName, modVersion: modVersion });
            }

            updateMenuButtons();

            // Reset the save loading flag after initialization is complete
            setTimeout(function() {
                if (!Game.JNE) {
                    Game.JNE = {};
                }
                Game.JNE.isLoadingFromSave = false;
                checkAndMarkBeyondTheLeaderboard();
            }, 1000);

            // Reapply shadow achievement setting
            if (modSettings.shadowAchievements !== undefined) {
                applyShadowAchievementChange(modSettings.shadowAchievements);
            }

            // Hook into the game's ticker system (guard against multiple registrations from rapid reloads)
            if (!tickerHookRegistered && Game.modHooks && Game.modHooks['ticker']) {
                tickerHookRegistered = true;
                Game.modHooks['ticker'].push(function() {
                    var newsItems = [];

                    // Always show these news items
                    newsItems.push('News : People all over the globe are suddenly feeling much less accomplished. Scientists baffled.');
                    newsItems.push('News : Things seem different, no one can place a finger on it, but everything looks tilted 4 degrees to the left, or maybe it is to the right.');
                    newsItems.push('News : General tribalism and competition increase. People proudly stating how many challenges they have completed, earth being divided into camps.');

                    // Lunar New Year zodiac news item
                    if (Game.season === 'lunarnewyear' && Game.JNE && Game.JNE.getCurrentLunarZodiac) {
                        var zodiac = Game.JNE.getCurrentLunarZodiac();
                        if (zodiac) {
                            var zodiacNews = {
                                'Rat': "local cookie hoarders insist they are not hoarding, merely preparing for abundance.",
                                'Ox': "steady bakers report that slow, patient kneading is still somehow faster than management meetings.",
                                'Tiger': "officials remind citizens that roaring at the oven does not make cookies bake faster, but early studies are promising.",
                                'Rabbit': "lucky red envelopes found stuffed with cookies, crumbs, and one very confused carrot.",
                                'Dragon': "fireworks briefly spell out 'prosperity' before forming a suspiciously cookie-shaped smoke cloud.",
                                'Snake': "wrinklers seen quietly circling reunion dinners and pretending they were invited.",
                                'Horse': "deliveries of dumplings, lanterns, and suspiciously fast cookies arrive ahead of schedule.",
                                'Sheep': "soft lantern light, warm wishes, and a flock of cookies bring gentle abundance to the bakery.",
                                'Monkey': "mischievous bakers swap the fortune slips with recipes, coupons, and one prophecy about banana bread.",
                                'Rooster': "dawn celebrations start early after one loud bird mistakes a golden cookie for the sun.",
                                'Dog': "loyal bakery guardians keep watch over the lanterns, the dumplings, and definitely not your unattended plate.",
                                'Pig': "prosperity experts recommend eating well, sharing generously, and leaving room for just one more cookie."
                            };
                            if (zodiacNews[zodiac.animal]) {
                                newsItems.push('News : Year of the ' + zodiac.animal + ': ' + zodiacNews[zodiac.animal]);
                            }
                        }
                    }

                    // Conditional news items
                    if (Game.AchievementsOwned >= 500) {
                        newsItems.push('News : Reports from all over the globe of new kittens being spotted. Early reports suggest they are much lazier than normal.');
                    }

                    if (modTracking.templeSwapsTotal >= 25) {
                        newsItems.push('News : Pantheon activity spikes as gods are swapped at alarming rates. Gods are confused. People are more confused, unsure who they are worshipping.');
                    }

                    if (modTracking.soilChangesTotal >= 20) {
                        newsItems.push('News : Soil composition changes detected. Gardeners report "increased anxiety and delight."');
                    }

                    if (lifetimeData.wrathCookiesClicked >= 500) {
                        newsItems.push('News : Wrath cookies are being clicked at unprecedented rates. Scientists concerned.');
                    }

                    if (lifetimeData.stockMarketAssets >= 25000000) {
                        newsItems.push('News : Stock market profits are soaring. Economists confused. Some traders seem inclined to lose all their money for no apparent reason.');
                    }

                    if ((Game.Objects['Farm'].minigame && Game.Objects['Farm'].minigame.convertTimes || 0) >= 3) {
                        newsItems.push('News : Garden sacrifices are on the rise. Plants are nervous, sugar hornets seem pleased.');
                    }

                    if (lifetimeData.wrinklersPopped >= 1000) {
                        newsItems.push('News : Wrinklers are being popped at record rates. Eldritch beings are annoyed. Rumors of a new wrinkler in the universe, though no one has actually seen it.');
                    }

                    if (lifetimeData.elderCovenantToggles + lifetimeData.pledges >= 300) {
                        newsItems.push('News : Elder covenants are increasing. Grandmas are confused and becoming bipolar, things are getting weird in here.');
                    }

                    if (lifetimeData.reindeerClicked >= 500) {
                        newsItems.push('News : Seasonal reindeer are being clicked more often. Santa is concerned, but says elf spirits remain high at the North Pole.');
                    }

                    if (Game.Achievements['Calendar Abuser'] && Game.Achievements['Calendar Abuser'].won) {
                        newsItems.push('News : Holiday seasons seem to be flipping around randomly and in quick succession. Many people are not noticing but this reporter is frankly concerned and alarmed.');
                    }

                    if (Game.Achievements['Archwizard'] && Game.Achievements['Archwizard'].won) {
                        newsItems.push('News : Spell abuse on the rise, people seem to be casting spells at a record rate. Judgement and safety concerns are rising.');
                    }

                    if (modTracking.soilChangesTotal >= 25) {
                        newsItems.push('News : Soil changes are becoming more common. Gardeners are confused. Rumors of a new soil in the universe.');
                    }

                    return newsItems;
                });
            }

            // refresh CM's cache after save load completes
            setTimeout(function() {
                if (typeof CM !== 'undefined' && CM.Sim && typeof CM.Sim.CopyData === 'function') {
                    try {
                        CM.Sim.CopyData();
                        console.log('JNE: CookieMonster data refreshed after save load');
                    } catch (e) {
                    }
                }
            }, 3500); // Slightly after the 3000ms ticker hook delay
        }, 3000); // Give extra time for everything to settle

    }

    // ============================================================================
    // SAVE DATA COMPRESSION FUNCTIONS
    // ============================================================================
    // Save ids: owned names are saved as indexes into JNEData.saveIds[kind] (append-only, see tools/gen_save_ids.js).
    // Names missing from the list stay names, so saves may mix both.
    var saveIdCache = null;
    // ids this build cannot resolve; written back unchanged. Reset on load and hard reset.
    var carriedSaveIds = { a: [], u: [], cu: [] };
    function saveIdTables() {
        var ids = (window.JNEData && window.JNEData.saveIds) || {};
        if (!saveIdCache || saveIdCache.src !== ids) {
            saveIdCache = { src: ids, index: {} };
            ['achievements', 'upgrades', 'heavenly'].forEach(function(kind) {
                var map = Object.create(null);
                (ids[kind] || []).forEach(function(n, i) { if (!(n in map)) map[n] = i; });
                saveIdCache.index[kind] = map;
            });
        }
        return { list: ids, index: saveIdCache.index };
    }

    function withCarried(ids, carried) {
        var out = ids.slice();
        carried.forEach(function(c) { if (out.indexOf(c) === -1) out.push(c); });
        return out;
    }

    // '#<n>' marks a heavenly id this build cannot resolve
    function namesToSaveIds(kind, names) {
        var index = saveIdTables().index[kind];
        return (names || []).map(function(n) {
            if (typeof n !== 'string') return n;
            if (index[n] !== undefined) return index[n];
            var held = /^#(\d+)$/.exec(n);
            if (held && kind === 'heavenly') return Number(held[1]);
            return kind === 'achievements' ? n.replace(/%/g, '[PCT]') : n;
        });
    }

    // unknown ids: kept as '#<n>' (keepUnknown) or pushed onto `carry`
    function saveIdsToNames(kind, entries, keepUnknown, carry) {
        var list = saveIdTables().list[kind] || [];
        var out = [];
        (Array.isArray(entries) ? entries : []).forEach(function(e) {
            if (typeof e === 'number') {
                if (list[e] !== undefined) out.push(list[e]);
                else if (keepUnknown) out.push('#' + e);
                else if (carry && carry.indexOf(e) === -1) carry.push(e);
            } else if (typeof e === 'string') {
                out.push(kind === 'achievements' ? e.replace(/\[PCT\]/g, '%') : e);
            }
        });
        return out;
    }

    function heavenlyBlockToSave(block) {
        if (typeof block !== 'string' || block === '') return block;
        var obj;
        try { obj = JSON.parse(block); } catch (e) { return block; }
        if (!obj || typeof obj !== 'object') return block;
        if (Array.isArray(obj.boughtUpgrades)) obj.boughtUpgrades = namesToSaveIds('heavenly', obj.boughtUpgrades);
        if (obj.revokedBackup && Array.isArray(obj.revokedBackup.names)) obj.revokedBackup.names = namesToSaveIds('heavenly', obj.revokedBackup.names);
        return obj;
    }
    function heavenlyBlockFromSave(obj) {
        if (Array.isArray(obj.boughtUpgrades)) obj.boughtUpgrades = saveIdsToNames('heavenly', obj.boughtUpgrades, true);
        if (obj.revokedBackup && Array.isArray(obj.revokedBackup.names)) obj.revokedBackup.names = saveIdsToNames('heavenly', obj.revokedBackup.names, true);
        return obj;
    }

    function lumpDiagForSave() {
        if (typeof Game.lumpT !== 'number' || !isFinite(Game.lumpT)) return null;
        return [Math.floor(Game.lumpT), Math.round(Game.lumpOverripeAge || 0), Date.now()];
    }

    var lumpStartupWindow = true, lumpStartupLoadSeen = false, lumpReconcileSeq = 0;
    function closeLumpStartupWindow() { setTimeout(function() { lumpStartupWindow = false; }, 0); }
    function noteLumpDiag(lp, challenge) {
        var startup = lumpStartupWindow && !lumpStartupLoadSeen;
        lumpStartupLoadSeen = true;
        lumpReconcileSeq++;
        try {
            if (!Game.JNE) Game.JNE = {};
            var d = { saved: Array.isArray(lp) ? lp : null, loadedAt: Date.now(), lumpT: Game.lumpT, overripe: Game.lumpOverripeAge, startup: startup };
            d.stale = !!(d.saved && !challenge && typeof Game.lumpT === 'number' && Game.lumpT < d.saved[0] - 1000); // challenge runs swap lumpT
            Game.JNE.lumpDiag = d;
            if (d.stale) errorLog('Sugar lump timer is older than the one this save was written with: ' + JSON.stringify(d));
            if (!challenge && d.saved) scheduleLumpReconcile(d, lumpReconcileSeq);
        } catch (e) {}
    }

    function reconcileStartupLumps(lp, seen) {
        if (!Array.isArray(lp) || typeof lp[0] !== 'number' || typeof Game.lumpT !== 'number') return { skipped: 'no saved timer' };
        if (!Game.canLumps || !Game.canLumps() || Game.ascensionMode == 1) return { skipped: 'lumps off' };
        if (seen && Game.lumpT !== seen.lumpT) return { skipped: 'timer changed since load' };
        var tS = lp[0], now = Date.now();
        var hadGod = Object.prototype.hasOwnProperty.call(Game, 'hasGod'), god = Game.hasGod;
        var slot = Game.JNE && Game.JNE.dragonSlot3, slotOn = slot && slot.unlocked;
        var ovStart, ovReal;
        try {
            if (!seen) { Game.hasGod = undefined; if (slot) slot.unlocked = 0; }
            Game.computeLumpTimes(); ovStart = seen ? seen.ov : Game.lumpOverripeAge;
        } finally {
            if (hadGod) Game.hasGod = god; else delete Game.hasGod;
            if (slot) slot.unlocked = slotOn;
            Game.computeLumpTimes(); ovReal = Game.lumpOverripeAge;
        }
        if (!(ovStart > 0) || !(ovReal > 0) || tS > now) return { skipped: 'bad timer' };
        // vanilla sets lumpT from a second Date.now() after harvesting, so it lands a few ms past tS + n x overripe
        var nStart = Math.round((Game.lumpT - tS) / ovStart), tol = Math.min(2000, ovStart / 100);
        if (nStart < 0 || Math.abs(Game.lumpT - (tS + nStart * ovStart)) > tol) return { skipped: 'timer changed since load' };
        var nReal = Math.floor((now - tS) / ovReal);
        if (nReal < nStart) return { skipped: 'would remove lumps' };
        if (nReal === nStart && ovReal === ovStart) return { skipped: 'nothing differs' };
        var extra = nReal - nStart;
        if (extra > 0) {
            if (nStart === 0) { // vanilla granted nothing: the first one keeps the saved type
                Game.harvestLumps(1, true);
                Game.lumpCurrentType = 0;
                if (extra > 1) Game.harvestLumps(extra - 1, true);
            } else {
                Game.lumpCurrentType = 0;
                Game.harvestLumps(extra, true);
            }
            if (Game.Notify) Game.Notify('', 'You harvested <b>' + extra + '</b> more sugar lump' + (extra === 1 ? '' : 's') + ' while you were away.', [29, 14]);
        }
        if (nReal >= 1) {
            Game.lumpT = tS + nReal * ovReal;
            Game.computeLumpType();
        }
        return { fixed: extra > 0 || nReal >= 1, extra: extra, nStart: nStart, nReal: nReal, ovStart: ovStart, ovReal: ovReal };
    }

    function scheduleLumpReconcile(diag, seq) {
        var since = Date.now();
        // never inside load(): on an import vanilla runs its catch-up right after the mod loads
        setTimeout(function attempt() {
            try {
                if (seq !== lumpReconcileSeq) return; // a newer load took over
                var J = Game.JNE || {}, temple = Game.Objects && Game.Objects['Temple'];
                var pantheonReady = typeof Game.hasGod === 'function' || !temple || !(temple.level > 0);
                // the heavenly block only clears when its module loads, which never happens with the setting off
                var huPending = !!J._huFileBlock && !!modSettings.enableHeavenlyUpgrades;
                var restored = !huPending && !J._isRestoringData && !(J.isLoadPending && J.isLoadPending());
                if (!(restored && pantheonReady && !J._pendingPantheon)) {
                    if (Date.now() - since < 90000) { setTimeout(attempt, 1000); return; }
                    if (!restored) return; // a Pantheon that never loads is not counted by vanilla either
                }
                var seen = J._lumpLoadSeen && J._lumpLoadSeen.at >= diag.loadedAt ? J._lumpLoadSeen : null;
                if (!seen && !diag.startup) { diag.reconciled = { skipped: 'no catch-up record' }; return; }
                diag.reconciled = reconcileStartupLumps(diag.saved, seen);
                if (diag.reconciled.fixed) debugLog('Offline sugar lump catch-up corrected:', JSON.stringify(diag.reconciled));
            } catch (e) { errorLog('Lump reconcile failed:', e && e.message ? e.message : e); }
        }, 1000);
    }

    function compressSaveData(saveObj) {
        try {
            var huBlock = heavenlyBlockToSave(saveObj.heavenlyUpgrades);

            var terminalData = saveObj.terminal;
            if (typeof terminalData === 'string' && terminalData.indexOf('%') !== -1) {
                try {
                    terminalData = decodeURIComponent(terminalData);
                } catch (e) {}
            }

            var wonAchievements = withCarried(namesToSaveIds('achievements', Object.keys(saveObj.achievements || {})
                .filter(function(k) { return saveObj.achievements[k].won; })), carriedSaveIds.a);

            const compressed = {
                v: saveObj.version,
                ts: saveObj.saveTimestamp,
                u: withCarried(namesToSaveIds('upgrades', Object.keys(saveObj.upgrades || {})
                    .filter(function(k) { return saveObj.upgrades[k].bought; })), carriedSaveIds.u),
                cu: withCarried(namesToSaveIds('upgrades', Object.keys(saveObj.upgrades || {}) // coupons found but not bought
                    .filter(function(k) { return saveObj.upgrades[k].unlocked && !saveObj.upgrades[k].bought; })), carriedSaveIds.cu),
                a: wonAchievements,
                hu: huBlock,
                lt: saveObj.lifetime,
                s: saveObj.settings,
                t: terminalData,
                dl: saveObj.downlineMinigame,
                pm: saveObj.potionsMinigame,
                pmo: Game.JNE && Game.JNE.potionsSavedDataIsOpen,
                ce: saveObj.clonesMinigame,
                ss: saveObj.seasonState,
                mt: saveObj.modTracking,
                ca: saveObj.cookieAge,
                cm: saveObj.challengeMode,
                ace: saveObj.accomplishmintEndTime,
                acw: saveObj.accomplishmintWon,
                acb: saveObj.accomplishmintBest,
                cr: saveObj.challengeRun,
                alt: saveObj.accomplishmintLastLumpT,
                aps: saveObj.accomplishmintPreSnap,
                acm: saveObj.accomplishmintPreMinigames,
                ppr: saveObj.puzzlePreRun,
                lp: saveObj.lumpDiag
            };

            return JSON.stringify(compressed);
        } catch (e) {
            errorLog('compressSaveData: Error compressing save data:', e);
            return JSON.stringify(saveObj);
        }
    }

    function decompressSaveData(str) {
        try {
            const data = JSON.parse(str);

            // uncompressed format: also what compressSaveData's error fallback writes, so keep reading it
            if (data.version !== undefined) {
                return data;
            }

            const upgrades = {};
            carriedSaveIds = { a: [], u: [], cu: [] };
            saveIdsToNames('upgrades', data.u, false, carriedSaveIds.u).forEach(function(name) {
                upgrades[name] = {bought: 1};
            });
            saveIdsToNames('upgrades', data.cu, false, carriedSaveIds.cu).forEach(function(name) {
                upgrades[name] = {bought: 0, unlocked: 1};
            });

            const achievements = {};
            saveIdsToNames('achievements', data.a, false, carriedSaveIds.a).forEach(function(name) {
                achievements[name] = {won: 1};
            });

            var heavenlyUpgradesObj = {
                version: "1.0.7",
                upgrades: {}
            };

            if (data.hu) {
                if (typeof data.hu === 'string') {
                    try {
                        var parsedHU = JSON.parse(data.hu);
                        // Preserve all fields from parsed data
                        if (parsedHU && typeof parsedHU === 'object') {
                            heavenlyUpgradesObj = parsedHU;
                        }
                    } catch (e) {}
                } else if (typeof data.hu === 'object') {
                    heavenlyUpgradesObj = data.hu;
                }
                heavenlyBlockFromSave(heavenlyUpgradesObj);
            }
            // Read-only: older saves keep the owned list in h when hu is missing or unusable (never written now).
            if (!Array.isArray(heavenlyUpgradesObj.boughtUpgrades) && Array.isArray(data.h)) {
                heavenlyUpgradesObj.boughtUpgrades = saveIdsToNames('heavenly', data.h, true);
            }

            var huData = JSON.stringify(heavenlyUpgradesObj);

            var potionsData = data.pm || '';
            var potionsIsOpen = data.pmo;
            if (typeof potionsIsOpen === 'boolean') {
                if (!Game.JNE) Game.JNE = {};
                Game.JNE.potionsSavedDataIsOpen = potionsIsOpen;
            }

            var terminalData = data.t;

            return {
                version: data.v,
                saveTimestamp: data.ts,
                upgrades: upgrades,
                achievements: achievements,
                lifetime: data.lt,
                settings: data.s,
                terminal: terminalData,
                downlineMinigame: data.dl,
                potionsMinigame: potionsData,
                clonesMinigame: data.ce,
                modTracking: data.mt,
                cookieAge: data.ca,
                heavenlyUpgrades: huData,
                seasonState: data.ss,
                challengeMode: data.cm,
                accomplishmintEndTime: data.ace,
                accomplishmintWon: data.acw,
                accomplishmintBest: data.acb,
                challengeRun: data.cr,
                accomplishmintLastLumpT: data.alt,
                accomplishmintPreSnap: data.aps,
                accomplishmintPreMinigames: data.acm,
                puzzlePreRun: data.ppr,
                lumpDiag: data.lp
            };
        } catch (e) {
            errorLog('decompressSaveData: Error decompressing save data:', e);
            return {
                version: modVersion,
                upgrades: {},
                achievements: {},
                lifetime: {}
            };
        }
    }

    // Puzzle Mode (103)
    var PUZZLE_MODE_ID = 103;
    var puzzleMinCookies = 8e55;
    var puzzleBuildingRequirements = [{ key: 'Farm', label: 'Level 9 farms', level: 9 }, { key: 'Wizard tower', label: 'Level 1 wizard towers', level: 1 }, { key: 'Temple', label: 'Level 1 temples', level: 1 }, { key: 'Bank', label: 'Level 1 banks', level: 1 }];
    var puzzleRequiredUpgrades = ['Inspired checklist', 'Golden switch', 'Shimmering veil', 'Season switcher', 'Elder spice', 'How to bake your dragon', 'Classic dairy selection', 'Basic wallpaper assortment', 'Heralds', 'Wrapping paper', 'Fanciful dairy selection', 'Distinguished wallpaper assortment', 'Sound test', 'Pet the dragon'];
    var puzzleLumpKeys = ['lumps', 'lumpT', 'lumpCurrentType', 'lumpMatureAge', 'lumpRipeAge', 'lumpOverripeAge', 'lumpRefill', 'lumpsTotal'];
    // counters/perk state serialized by vanilla WriteSave that must not leak from a challenge run
    var puzzleMiscKeys = ['cookies', 'cookiesEarned', 'cookieClicks', 'goldenClicks', 'goldenClicksLocal', 'missedGoldenClicks', 'handmadeCookies', 'cookiesPsRawHighest', 'cookiesSucked', 'wrinklersPopped', 'reindeerClicked', 'santaLevel', 'dragonLevel', 'dragonAura', 'dragonAura2', 'season', 'baseSeason', 'seasonT', 'seasonUses', 'fortuneGC', 'fortuneCPS', 'pledges', 'nextResearch', 'researchT', 'elderWrath', 'heralds', 'cookiesReset', 'prestige', 'heavenlyChips', 'heavenlyChipsSpent', 'heavenlyCookies', 'resets', 'AchievementsOwned', 'TickerClicks'].concat(puzzleLumpKeys);
    var puzzleModeActive = false;
    var puzzleSnapshot = null;
    var puzzleOrig = {};
    var reincarnateOrig = {};

    // challenge-mode helpers
    function wrapInto(store, obj, key, make) { if (!(key in store)) store[key] = [obj, obj[key]]; obj[key] = make(store[key][1]); }
    function unwrapAll(store) { for (var k in store) { store[k][0][k] = store[k][1]; delete store[k]; } }
    function recountOwned() {
        Game.AchievementsOwned = Game.UpgradesOwned = 0;
        for (var a in Game.Achievements) { var x = Game.Achievements[a]; if (x.won && Game.CountsAsAchievementOwned(x.pool)) Game.AchievementsOwned++; }
        for (var u in Game.Upgrades) { var x = Game.Upgrades[u]; if (x.bought && Game.CountsAsUpgradeOwned(x.pool)) Game.UpgradesOwned++; }
    }
    // grant every seed and block sac
    function challengeGarden(store, modeName) {
        var M = Game.Objects['Farm'] && Game.Objects['Farm'].minigame;
        if (!M || !M.plants) return null;
        for (var k in M.plants) if (!M.plants[k].unlocked && M.unlockSeed) M.unlockSeed(M.plants[k]);
        if (M.getUnlockedN) M.getUnlockedN();
        wrapInto(store, M, 'convert', function() { return function() { return false; }; });
        wrapInto(store, M, 'askConvert', function() { return function() { Game.Prompt('<id ChallengeNoSacrifice><h3>Garden sacrifice</h3><div class="block">The garden cannot be sacrificed during <b>' + modeName + '</b>.</div>', ['Okay']); return false; }; });
        return M;
    }

    function registerPuzzleChallengeMode() {
        if (!Game.ascensionModes) return;
        if (!Game.ascensionModes[PUZZLE_MODE_ID]) {
            Game.ascensionModes[PUZZLE_MODE_ID] = {
                name: 'Puzzle mode',
                dname: 'Puzzle mode',
                desc: 'Sets up the game with everything needed to attempt the <b>Mysteries of the Cookie Age</b> puzzles. All requirements are automatically granted to you during your next ascension.<div class="line"></div><b>No prestige</b> is earned from this run, and <b>no achievements</b> may be obtained outside of the Cookie Age puzzle achievements. <b>Puzzle progress is saved between ascensions.</b> Ascend again to return to normal gameplay.',
                icon: [7, 17, getSpriteSheet('custom')]
            };
        }
        if (Game._jnePatchedAscensionIcons) return;
        Game._jnePatchedAscensionIcons = true;
        var sheet = getSpriteSheet('custom');
        var css = document.createElement('style');
        css.textContent = '#challengeModeSelector103,#challengeModeSelector104{background-image:url(' + sheet + ') !important;}';
        document.head.appendChild(css);
        var origUpdate = Game.UpdateAscensionModePrompt;
        Game.UpdateAscensionModePrompt = function() {
            origUpdate.call(this);
            if (Game.nextAscensionMode === PUZZLE_MODE_ID || Game.nextAscensionMode === ACCOMPLISHMINT_ID) { var d = l('ascendModeButton').firstChild; if (d) d.style.backgroundImage = 'url(' + sheet + ')'; }
        };
    }

    function takePuzzleSnapshot() {
        var snap = { buildings: {}, upgradeState: {}, achievements: {}, gardenSeeds: null, misc: {} };
        for (var m = 0; m < puzzleMiscKeys.length; m++) snap.misc[puzzleMiscKeys[m]] = Game[puzzleMiscKeys[m]];
        for (var name in Game.Objects) {
            var b = Game.Objects[name];
            snap.buildings[name] = [b.amount, b.highest || 0, b.totalCookies || 0, b.level, b.bought || 0, b.free || 0];
        }
        for (var n in Game.Upgrades) snap.upgradeState[n] = [Game.Upgrades[n].bought, Game.Upgrades[n].unlocked];
        for (var a in Game.Achievements) snap.achievements[a] = Game.Achievements[a].won;
        var M = Game.Objects['Farm'] && Game.Objects['Farm'].minigame;
        if (M && M.plants) {
            snap.gardenSeeds = [];
            for (var k in M.plants) if (M.plants[k].unlocked) snap.gardenSeeds.push(k);
        }
        return snap;
    }

    function restorePuzzleSnapshot(snap, full) {
        if (!snap) return;
        if (full) {
            Game.BuildingsOwned = 0;
            for (var name in snap.buildings) {
                var b = Game.Objects[name], s = snap.buildings[name];
                b.amount = s[0]; b.highest = s[1]; b.totalCookies = s[2]; b.level = s[3];
                b.bought = s[4] || 0; b.free = s[5] || 0; b.refresh();
                Game.BuildingsOwned += b.amount;
            }
            for (var k in snap.misc) Game[k] = snap.misc[k];
        } else {
            for (var name in snap.buildings) if (Game.Objects[name]) Game.Objects[name].level = snap.buildings[name][3];
            puzzleLumpKeys.forEach(function(k) { Game[k] = snap.misc[k]; });
        }
        for (var a in snap.achievements) { var ach = Game.Achievements[a]; if (ach) ach.won = snap.achievements[a]; }
        for (var u in snap.upgradeState) { var u2 = Game.Upgrades[u]; if (u2) { u2.bought = snap.upgradeState[u][0]; u2.unlocked = snap.upgradeState[u][1]; } }
        recountOwned();
        if (snap.gardenSeeds) {
            var M = Game.Objects['Farm'] && Game.Objects['Farm'].minigame;
            if (M && M.plants && M.lockSeed && M.unlockSeed) {
                for (var k in M.plants) if (M.plants[k].unlocked) M.lockSeed(M.plants[k]);
                for (var i = 0; i < snap.gardenSeeds.length; i++) if (M.plants[snap.gardenSeeds[i]]) M.unlockSeed(M.plants[snap.gardenSeeds[i]]);
                if (M.getUnlockedN) M.getUnlockedN();
            }
        }
    }

    function setupPuzzlePerks() {
        Game.cookies = Math.max(Game.cookies, puzzleMinCookies);
        for (var name in Game.Objects) {
            var b = Game.Objects[name];
            if (b.amount < 100) b.getFree(100 - b.amount);
        }
        puzzleBuildingRequirements.forEach(function(r) { var b = Game.Objects[r.key]; if (b && b.level < r.level) b.level = r.level; });
        puzzleRequiredUpgrades.forEach(function(n) { var u = Game.Upgrades[n]; if (u && !u.bought) u.earn(); });
        if (Game.LoadMinigames) Game.LoadMinigames();
        applyPuzzleGarden();
        Game.recalculateGains = 1;
        Game.storeToRefresh = 1;
        Game.upgradesToRebuild = 1;
    }

    function applyPuzzleGarden() {
        if (!puzzleModeActive) return;
        if (!challengeGarden(puzzleOrig, 'Puzzle mode')) setTimeout(applyPuzzleGarden, 250);
    }

    function installPuzzleWrappers() {
        wrapInto(puzzleOrig, Game, 'Win', function(o) { return function(what) {
            if (puzzleModeActive && typeof what === 'string') {
                var ca = window.CookieAge;
                if (!(Game.JNE && Game.JNE.enableCookieAge && ca && ca.isPuzzleAchievement && ca.isPuzzleAchievement(what))) return;
            }
            return o.apply(this, arguments);
        }; });
        wrapInto(puzzleOrig, Game, 'Earn', function(o) { return function(n) {
            if (puzzleModeActive) { Game.cookies += n; return; }
            return o.apply(this, arguments);
        }; });
        wrapInto(puzzleOrig, Game, 'Dissolve', function(o) { return function(n) {
            if (puzzleModeActive) { Game.cookies = Math.max(0, Game.cookies - n); return; }
            return o.apply(this, arguments);
        }; });
    }

    function removePuzzleWrappers() { unwrapAll(puzzleOrig); }

    function setupPuzzleMode() {
        if (!puzzleModeActive) {
            puzzleModeActive = true;
            puzzleSnapshot = takePuzzleSnapshot();
            // lifetime counts from the run are discarded on exit, so keep the pre-run totals
            puzzleSnapshot.lifetime = JSON.parse(JSON.stringify(lifetimeData));
            puzzleSnapshot.modTracking = JSON.parse(JSON.stringify(modTracking));
            installPuzzleWrappers();
        }
        setupPuzzlePerks();
    }

    function teardownPuzzleMode(skipRestore) {
        if (!puzzleModeActive) return;
        removePuzzleWrappers();
        if (!skipRestore) {
            restorePuzzleSnapshot(puzzleSnapshot, false);
            if (puzzleSnapshot.lifetime) {
                for (var pk in puzzleSnapshot.lifetime) lifetimeData[pk] = puzzleSnapshot.lifetime[pk];
                for (var pm in puzzleSnapshot.modTracking) modTracking[pm] = puzzleSnapshot.modTracking[pm];
                if (Game.JNE) { Game.JNE.cookieFishCaught = 0; Game.JNE.bingoJackpotWins = 0; }
            }
        }
        puzzleModeActive = false;
        puzzleSnapshot = null;
    }

    function handlePuzzleModeReset(hard) {
        // ascensionMode is set before Game.Reset runs OnAscend is still 1 during a reincarnate reset but 0 during a hard reset, which also discriminates entry from wipe
        var isPuzzle = !hard && Game.OnAscend && Game.ascensionMode === PUZZLE_MODE_ID;
        var isAccomp = !hard && Game.OnAscend && Game.ascensionMode === ACCOMPLISHMINT_ID;
        if (puzzleModeActive && !isPuzzle) teardownPuzzleMode(hard);
        if (accomplishmintActive && !isAccomp) teardownAccomplishmint(hard);
        if (isPuzzle) setupPuzzleMode();
        else if (isAccomp) {
            var freshRun = !accomplishmintActive;
            setupAccomplishmint();
            // entry only: a reload restores the run's own potions state from the save
            if (freshRun) resetPotionsForRun();
        }
    }

    // a fresh game's potions state (no discovered potions or reagents), keeping the permanent achievement memory
    function resetPotionsForRun() {
        if (typeof PotionsM === 'undefined' || !PotionsM || !PotionsM._resetImpl) return;
        var keepAch = PotionsM._knownAchWon;
        PotionsM._resetImpl(true);
        PotionsM._knownAchWon = keepAch;
    }

    // Accomplishmint (104)
    var ACCOMPLISHMINT_ID = 104;
    var accomplishmintActive = false, accomplishmintEnded = false, accomplishmintEndTime = 0, accomplishmintSnapshot = null, accomplishmintLastLumpT = 0, accomplishmintLastSweepT = 0, accomplishmintWon = {}, accomplishmintBest = 0, accompClearUntil = 0, accomplishmintLoadedCleaned = false;
    // achievements suppressed during challenge
    var accomplishmintSuppressed = { 'Keeper of the conservatory': 1, 'The whole pantry': 1, 'The complete works of questionable medicine': 1, 'Stir crazy': 1, 'Hoardiculturalist': 1, 'Advanced Placement Alchemy': 1, 'Fever without dawn': 1, 'Beyond the Leaderboard': 1, 'Third-party': 1, 'Seedless to eternity': 1, 'Seedless to infinity': 1, 'Seedless to beyond': 1, 'I feel the need for seed': 1 };
    var accomplishmintOrig = {};
    // upgrades un-earned for the challenge
    var accomplishmintDisabledUpgrades = ['Starter kit', 'Starter kitchen', 'Sugar predictor', 'Sugar insight', 'Positive feedback loop'];
    var accompDisabledSet = {};
    for (var i = 0; i < accomplishmintDisabledUpgrades.length; i++) accompDisabledSet[accomplishmintDisabledUpgrades[i]] = 1;
    function vanillaKittenThreshold(u) {
        if (!u || u.kitten !== 1 || typeof u.tier !== 'number') return -1;
        // vanilla thresholds: tier1=0.5*25, tier2=1*25, tier3=2*25, ...
        if (u.tier === 1) return 13;
        return (u.tier - 1) * 25;
    }
    // global stats zeroed for the challenge
    var accompZeroKeys = 'cookies cookiesEarned nextResearch researchT goldenClicks goldenClicksLocal missedGoldenClicks reindeerClicked wrinklersPopped resets pledges elderWrath cookieClicks handmadeCookies cookiesPsRawHighest cookiesSucked fortuneGC fortuneCPS santaLevel dragonLevel dragonAura dragonAura2 seasonT seasonUses prestige heavenlyChips heavenlyChipsSpent heavenlyCookies cookiesReset TickerClicks'.split(' ');

    function accompZeroObj(o) { for (var k in o) o[k] = o[k] === null ? null : (typeof o[k] === 'object' ? (Array.isArray(o[k]) ? [] : {}) : 0); }
    // capture/zero minigame counters
    function accompCounterIO(store, restore) {
        var P = (typeof PotionsM !== 'undefined') && PotionsM && PotionsM.G;
        var targets = [
            [Game.Objects['Farm'] && Game.Objects['Farm'].minigame, 'farm', ['harvests', 'harvestsTotal']],
            [Game.Objects['Wizard tower'] && Game.Objects['Wizard tower'].minigame, 'grim', ['spellsCast', 'spellsCastTotal']],
            [Game.Objects['Bank'] && Game.Objects['Bank'].minigame, 'bank', ['profit']],
            [P, 'potions', ['potionsBrewed', 'totalPotionsBrewed']],
            [Game.JNE, 'jne', ['cookieFishCaught', 'bingoJackpotWins']]
        ];
        for (var t = 0; t < targets.length; t++) {
            var M = targets[t][0], key = targets[t][1], ks = targets[t][2];
            if (!M) continue;
            if (restore) { if (store[key]) for (var i = 0; i < ks.length; i++) M[ks[i]] = store[key][i]; }
            else if (!store[key]) { store[key] = []; for (var i = 0; i < ks.length; i++) { store[key][i] = M[ks[i]] || 0; M[ks[i]] = 0; } }
        }
    }


    function registerAccomplishmintMode() {
        if (!Game.ascensionModes || Game.ascensionModes[ACCOMPLISHMINT_ID]) return;
        var baseDesc = 'All achievements are <b>temporarily</b> set to unwon. Within a <b>60 minute</b> game window see how many you can win.<br><br>We have <b>sped up</b> various aspects of the game to make it a bit more exciting, increased CpS, sugar growth times, mana regeneration, garden ticks, golden cookie spawn times, random drop chance, and more!<div class="line"></div><b>No prestige, sugar, or achievement progress</b> is retained from this ascension.';
        Game.ascensionModes[ACCOMPLISHMINT_ID] = { name: 'Accomplishmint', dname: 'Accomplishmint', icon: [9, 17, getSpriteSheet('custom')] };
        Object.defineProperty(Game.ascensionModes[ACCOMPLISHMINT_ID], 'desc', { get: function() { return baseDesc + (accomplishmintBest > 0 ? '<div class="line"></div>Highest score: <b>' + accomplishmintBest + ' achievement' + (accomplishmintBest !== 1 ? 's' : '') + '</b>' : ''); } });
    }

    function setupAccomplishmint() {
        if (!accomplishmintActive) {
            accomplishmintActive = true;
            accomplishmintLoadedCleaned = false;
            accomplishmintSnapshot = takePuzzleSnapshot();
            accomplishmintSnapshot.lifetime = JSON.parse(JSON.stringify(lifetimeData));
            accomplishmintSnapshot.modTracking = JSON.parse(JSON.stringify(modTracking));
            accomplishmintSnapshot.cookieAgeEnabled = !!modSettings.enableCookieAge;
            accomplishmintSnapshot.counters = {};
            accomplishmintSnapshot.fullDate = Game.fullDate;
            accomplishmintSnapshot.minigames = accomplishmintPreRun || capturePreRunMinigames();
            accomplishmintPreRun = null;
            installAccomplishmintWrappers();
        }
        accomplishmintEnded = false;
        accomplishmintEndTime = Date.now() + 3600000;
        accomplishmintLastLumpT = Date.now();
        accomplishmintWon = {};
        Game.fullDate = Date.now();
        for (var i in Game.Achievements) { Game.Achievements[i].won = 0; Game.Achievements[i]._restoredFromSave = false; }
        Game.AchievementsOwned = 0;
        var disabledUps = accomplishmintDisabledUpgrades.slice();
        for (var i in Game.Upgrades) { var u = Game.Upgrades[i]; if (u.pool === 'prestige' && !u.bought) u.earn(); else if (u.tier === 'fortune') disabledUps.push(u.name); }
        (Game.permanentUpgrades || []).forEach(function(pid) { if (typeof pid === 'number' && pid >= 0 && Game.UpgradesById[pid]) disabledUps.push(Game.UpgradesById[pid].name); });
        disabledUps.forEach(function(n) { var du = Game.Upgrades[n]; if (du) { du.bought = 0; du.unlocked = 0; } });
         for (var name in Game.Objects) { var b = Game.Objects[name]; b.amount = 0; b.bought = 0; b.free = 0; b.highest = 0; b.totalCookies = 0; b.level = 0; b.refresh(); }
        Game.BuildingsOwned = 0;
        for (var i = 0; i < accompZeroKeys.length; i++) Game[accompZeroKeys[i]] = 0;
        Game.season = Game.baseSeason;
        accompZeroObj(lifetimeData); accompZeroObj(modTracking); accompZeroObj(sessionBaselines); accompZeroObj(sessionDeltas);
        // disable Cookie Age for this run
        if (modSettings.enableCookieAge && typeof window.applyCookieAgeChange === 'function') window.applyCookieAgeChange(false, false);
        for (var i in Game.Upgrades) { var u = Game.Upgrades[i]; if (u.pool !== 'prestige' && u.pool !== 'toggle') { u.unlocked = 0; u.bought = 0; } }
        if (Game.killBuff) Game.killBuff('feedback loop');
        accompClearUntil = Date.now() + 1000;
        Game.lumps = 3; Game.lumpT = Date.now(); Game.lumpCurrentType = 0; Game.lumpsTotal = 0;
        Game.computeLumpTimes();
        Game.addClass('lumpsOn');
        // keep UpgradesOwned in sync after un-earning disabled upgrades and season drops
        recountOwned();
        Game.upgradesToRebuild = 1; Game.storeToRefresh = 1;
        // first golden cookie spawns
        Game.shimmerTypes['golden'].maxTime = Game.fps * 90;
        Game.shimmerTypes['golden'].minTime = Game.fps * 60;
        if (Game.LoadMinigames) Game.LoadMinigames();
        accompCounterIO(accomplishmintSnapshot.counters, false);
        Game.recalculateGains = 1;
        if (!l('accompTimer') && l('bakeryName')) {
            var el = document.createElement('div');
            el.id = 'accompTimer';
            el.style.cssText = 'text-align:center;font-size:14px;font-weight:bold;pointer-events:none;position:absolute;left:12.5%;width:75%;bottom:37px;background:rgba(0,0,0,0.4);border-radius:12px;padding:4px 0px;text-shadow:0px 1px 1px #000,0px 0px 4px #f00;opacity:0.9;z-index:100;';
            l('bakeryName').insertAdjacentElement('afterend', el);
        }
    }

    // wrappers only exist while the mode is active, so no accomplishmintActive checks needed inside them
    function installAccomplishmintWrappers() {
        wrapInto(accomplishmintOrig, Game, 'Win', function(o) { return function(what) {
            if (Game.OnAscend) return;
            if (accomplishmintSuppressed[what]) return;
            if (!accomplishmintEnded && typeof what === 'string' && Game.Achievements[what] && !Game.Achievements[what].won) accomplishmintWon[what] = true;
            return o.apply(this, arguments);
        }; });
        wrapInto(accomplishmintOrig, Game, 'Unlock', function(o) { return function(what) {
            if (accomplishmintActive) {
                var u = Game.Upgrades[what];
                if (u && u.kitten && !u.bought) {
                    var req = vanillaKittenThreshold(u);
                    if (req > 0 && Game.AchievementsOwned < req) return;
                }
            }
            return o.apply(this, arguments);
        }; });
        wrapInto(accomplishmintOrig, Game, 'EarnHeavenlyChips', function(o) { return function() { return o.call(this, 0); }; });
        wrapInto(accomplishmintOrig, Game, 'dropRateMult', function(o) { return function() { return o() * 3; }; });
        wrapInto(accomplishmintOrig, Game, 'computeLumpType', function(o) { return function() { o(); Game.lumpCurrentType = 0; }; });
        wrapInto(accomplishmintOrig, Game, 'computeLumpTimes', function(o) { return function() { o(); Game.lumpMatureAge = 300000; Game.lumpRipeAge = 305000; Game.lumpOverripeAge = 310000; }; });
        wrapInto(accomplishmintOrig, Game, 'SetResearch', function(o) { return function(what, time) { o(what, time); Game.researchT = Game.fps * 60; }; });
        wrapInto(accomplishmintOrig, Game, 'Logic', function(o) { return function() {
            if (accomplishmintEnded && !Game.OnAscend && !Game.AscendTimer) return;
            if (accomplishmintActive && !accomplishmintLoadedCleaned) {
                // post load cleanup
                accomplishmintLoadedCleaned = true;
                var leaked = 0;
                for (var an in Game.Achievements) { var ra = Game.Achievements[an]; if (ra && ra.won && !accomplishmintWon[an]) { ra.won = 0; ra._restoredFromSave = false; leaked++; } }
                if (leaked > 0) {
                    recountOwned();
                    for (var i in Game.Upgrades) { var u = Game.Upgrades[i]; if (u.kitten && !u.bought) u.unlocked = 0; }
                }
            }
            return o.apply(this, arguments);
        }; });
    }

    function removeAccomplishmintWrappers() { unwrapAll(accomplishmintOrig); }

    function endAccomplishmint() {
        accomplishmintEnded = true;
        var score = Object.keys(accomplishmintWon).length;
        var el = l('accompTimer');
        if (el) el.innerHTML = 'Accomplishmint time remaining 0:00<br>' + score + ' achievements won';
        Game.Prompt('<id AccomplishmintEnd><noClose><h3>Time\'s up!</h3><div class="block">You earned <b>' + score + ' achievement' + (score !== 1 ? 's' : '') + '</b> in 60 minutes.<br><br>The game is paused, take a moment to admire your accomplishments, then ascend when ready.</div>', [['Ascend', 'Game.ClosePrompt();Game.Ascend(1);'], ['Admire your work', 'Game.ClosePrompt();']]);
    }

    var accomplishmintPreRun = null;
    var accomplishmintPotionsRestored = false; // set when the exit ascend already put the pre-run potions back
    function capturePreRunMinigames() {
        var cd = window.ClonesMinigame && typeof window.ClonesMinigame.getCooldownEnd === 'function' ? window.ClonesMinigame.getCooldownEnd() : 0;
        return { potions: getPotionsMinigameSaveString(), cloneCooldown: cd };
    }
    // part: 'potions' or 'cooldown' restores only that half; omitted restores both
    function restorePreRunMinigames(mg, part) {
        if (!mg) return;
        if (part !== 'cooldown' && typeof mg.potions === 'string' && mg.potions !== '') setPotionsMinigameSave(mg.potions);
        if (part === 'potions') return;
        if (typeof mg.cloneCooldown === 'number' && window.ClonesMinigame && typeof window.ClonesMinigame.setCooldownEnd === 'function') window.ClonesMinigame.setCooldownEnd(mg.cloneCooldown);
    }

    function restoreRealPrestigeUpgrades() {
        var snap = accomplishmintSnapshot;
        if (!snap) return;
        for (var n in snap.upgradeState) {
            var u = Game.Upgrades[n];
            if (u && u.pool === 'prestige') { u.bought = snap.upgradeState[n][0]; u.unlocked = snap.upgradeState[n][1]; }
        }
        recountOwned();
    }

    // on a reload the heavenly block is applied after the run snapshot; only a genuine file block (the pre-run state) says what the player really owns
    function recaptureHeavenlyForRun(fileBlock) {
        if (!accomplishmintActive || !accomplishmintSnapshot || !fileBlock || !Array.isArray(fileBlock.boughtUpgrades)) return;
        for (var n in Game.Upgrades) {
            var u = Game.Upgrades[n];
            if (!u._heavenlyUpgrade || u.pool !== 'prestige') continue;
            var real = fileBlock.boughtUpgrades.indexOf(n) !== -1 ? 1 : 0;
            accomplishmintSnapshot.upgradeState[n] = [real, real];
            if (accompDisabledSet[n]) { u.bought = 0; u.unlocked = 0; }
            else if (!u.bought) u.earn();
        }
        recountOwned();
    }

    function teardownAccomplishmint(skipRestore) {
        if (!accomplishmintActive) return;
        removeAccomplishmintWrappers();
        if (!skipRestore && accomplishmintSnapshot) {
            restorePuzzleSnapshot(accomplishmintSnapshot, true);
            // restore
            for (var k in accomplishmintSnapshot.lifetime) lifetimeData[k] = accomplishmintSnapshot.lifetime[k];
            for (var k in accomplishmintSnapshot.modTracking) modTracking[k] = accomplishmintSnapshot.modTracking[k];
            accompCounterIO(accomplishmintSnapshot.counters, true);
            Game.fullDate = accomplishmintSnapshot.fullDate;
            if (accomplishmintSnapshot.cookieAgeEnabled && !modSettings.enableCookieAge && typeof window.applyCookieAgeChange === 'function') window.applyCookieAgeChange(true, false);
            if (Game.shimmerTypes && Game.shimmerTypes['golden']) { var _g = Game.shimmerTypes['golden']; _g.minTime = _g.getMinTime(_g); _g.maxTime = _g.getMaxTime(_g); }
            restorePreRunMinigames(accomplishmintSnapshot.minigames, accomplishmintPotionsRestored ? 'cooldown' : undefined);
            initializeSessionBaselines();
        }
        var score = Object.keys(accomplishmintWon).length;
        if (score > accomplishmintBest) accomplishmintBest = score;
        if (score >= 321 && Game.Achievements['Ready set go'] && !Game.Achievements['Ready set go'].won) markAchievementWon('Ready set go');
        accomplishmintActive = accomplishmintEnded = false;
        accomplishmintWon = {};
        accomplishmintSnapshot = null;
        accomplishmintPreRun = null;
        accomplishmintPotionsRestored = false;
        accompClearUntil = 0;
        accomplishmintLoadedCleaned = false;
        var el = l('accompTimer');
        if (el) el.remove();
    }

    function registerAccomplishmintHooks() {
        registerHook('cps', function(v) { return accomplishmintActive ? v * 10 : v; });
        registerHook('cookiesPerClick', function(v) { return accomplishmintActive ? v * 10 : v; });
        registerHook('logic', function() {
            // restore state when the mode ends
            if (accomplishmintActive && Game.ascensionMode !== ACCOMPLISHMINT_ID) { teardownAccomplishmint(!Game.OnAscend); return; }
            if (!accomplishmintActive) return;
            // hold the lock for 1 second then natural unlock conditions take over
            if (Date.now() < accompClearUntil) {
                for (var i in Game.Upgrades) { var u = Game.Upgrades[i]; if (u.pool !== 'prestige' && u.pool !== 'toggle') { u.unlocked = 0; u.bought = 0; } }
            }
            // sugar lumps are always normal
            if (Game.lumpCurrentType !== 0) Game.lumpCurrentType = 0;
            accompCounterIO(accomplishmintSnapshot.counters, false);
            var M = challengeGarden(accomplishmintOrig, 'Accomplishmint');
            if (M) wrapInto(accomplishmintOrig, M, 'computeStepT', function() { return function() { M.stepT = 60; }; });
            // throttle
            if (Date.now() - accomplishmintLastSweepT >= 1000) {
                accomplishmintLastSweepT = Date.now();
                 var swept = false;
                for (var an in Game.Achievements) { var ra = Game.Achievements[an]; if (ra && ra.won && !accomplishmintWon[an]) { ra.won = 0; ra._restoredFromSave = false; swept = true; } }
                if (swept) recountOwned();
                for (var i in Game.Upgrades) { var u = Game.Upgrades[i]; if (u.tier !== 'fortune' && accompDisabledSet[u.name] && (u.bought || u.unlocked)) { u.bought = 0; u.unlocked = 0; } }
                //stupid kitten BS
                for (var i in Game.Upgrades) { var u = Game.Upgrades[i], req = vanillaKittenThreshold(u); if (req > 0 && !u.bought && u.unlocked && Game.AchievementsOwned < req) u.unlocked = 0; }
            }
            if (!accomplishmintEnded && Date.now() - accomplishmintLastLumpT >= 300000) { Game.lumps++; accomplishmintLastLumpT = Date.now(); }
            var remaining = Math.max(0, accomplishmintEndTime - Date.now());
            var el = l('accompTimer');
            if (el) {
                el.style.display = Game.OnAscend ? 'none' : '';
                var mins = Math.floor(remaining / 60000), secs = Math.floor((remaining % 60000) / 1000);
                el.innerHTML = 'Accomplishmint time remaining ' + mins + ':' + (secs < 10 ? '0' : '') + secs + '<br>' + Object.keys(accomplishmintWon).length + ' achievements won';
            }
            if (!accomplishmintEnded && remaining <= 0) endAccomplishmint();
        });
        // vanilla only shows the challenge mode label when Game.resets>0
        if (!Game.JNE) Game.JNE = {};
        if (!Game.JNE.menuHooks) Game.JNE.menuHooks = [];
        Game.JNE.menuHooks.push(function() {
            if (!accomplishmintActive || Game.onMenu !== 'stats') return;
            var special = l('statsSpecial'), mode = Game.ascensionModes && Game.ascensionModes[ACCOMPLISHMINT_ID];
            if (!special || !mode || l('accompChallengeStat')) return;
            var div = document.createElement('div');
            div.className = 'listing'; div.id = 'accompChallengeStat';
            div.innerHTML = '<b>' + loc("Challenge mode:") + '</b><span style="cursor:pointer;" ' + Game.getTooltip('<div style="min-width:200px;text-align:center;font-size:11px;" id="tooltipChallengeMode">' + mode.desc + '</div>', 'top') + '><div class="icon" style="display:inline-block;float:none;transform:scale(0.5);margin:-24px -16px -19px -8px;' + writeIcon(mode.icon) + '"></div>' + mode.dname + '</span>';
            special.insertBefore(div, special.firstChild);
        });
    }

    // run the mod's unlock pass (the mod object is only reachable through the vanilla registry)
    function runUnlockPass() {
        var m = Game.mods && Game.mods['JustNaturalExpansionMod'];
        if (m && typeof m.checkAndUnlockAllUpgrades === 'function') m.checkAndUnlockAllUpgrades();
    }

    Game.registerMod('JustNaturalExpansionMod', {
        name: modName,
        version: modVersion,

        init: function() {
            modSaveData = { upgrades: {} };
            setTerminalMinigameSave('');
            setClonesMinigameSave('');

            this.initializeMod();
            Game.Win('Third-party');
            closeLumpStartupWindow();

            // If load() never runs (no save data yet), perform first-run initialization
            setTimeout(function() {
                if (!modLoadInvoked) {
                    if (debugMode) console.log('Just Natural Expansion: load() has not been invoked; running first-run setup.');
                    modLoadInvoked = true;
                    modSaveData = { upgrades: {} };
                    checkAndShowInitialChoice();
                }
            }, 0);
        },

        // Initialize mod
        initializeMod: function() {
            var versionDisplay = modVersion + (BETA_MODE ? ' BETA' : '');
            new Game.Notify(modName + ' v' + versionDisplay + ' Mod Loaded!', 'Use the options menu to configure settings for ' + modName + '.', modIcon);

            // flags must be set before syncing minigames
            if (!Game.JNE) Game.JNE = {};
            Game.JNE.modName = modName;
            Game.JNE.modVersion = modVersion;
            Game.JNE.enableMinigames = !!modSettings.enableMinigames;
            Game.JNE.enableJSMiniGame = !!modSettings.enableMinigames;
            Game.JNE.enableDownlineMinigame = !!modSettings.enableMinigames;
            Game.JNE.enablePotionsMinigame = !!modSettings.enableMinigames;
            Game.JNE.enableClonesMinigame = !!modSettings.enableMinigames;
            Game.JNE.getLifetimeReindeer = getLifetimeReindeer;
            Game.JNE.getLifetimeLanterns = getLifetimeLanterns;
            Game.JNE.getLifetimeTurkeys = getLifetimeTurkeys;
            Game.JNE.getZodiacVisitCount = getZodiacVisitCount;
            Game.JNE.getLifetimeStockMarketAssets = getLifetimeStockMarketAssets;
            Game.JNE.getLifetimeShinyWrinklers = getLifetimeShinyWrinklers;
            Game.JNE.getLifetimeClicklers = getLifetimeClicklers;
            Game.JNE.getLifetimeWrathCookies = getLifetimeWrathCookies;
            Game.JNE.getLifetimeCookieClicks = getLifetimeCookieClicks;
            Game.JNE.getLifetimeWrinklers = getLifetimeWrinklers;
            Game.JNE.getLifetimePledges = getLifetimePledges;
            Game.JNE.getLifetimeCookieFish = getLifetimeCookieFish;
            Game.JNE.getLifetimeBingoJackpotWins = getLifetimeBingoJackpotWins;

            // set _isRestoringData during vanilla buff restoration so HU modifiers don't compound on load
            if (Game.LoadSave && !Game.LoadSave._jneHooked) {
                var origLoadSave = Game.LoadSave;
                Game.LoadSave = function() {
                    if (!Game.JNE) Game.JNE = {};
                    Game.JNE._isRestoringData = true;
                    try {
                        return origLoadSave.apply(this, arguments);
                    } finally {
                        Game.JNE._isRestoringData = false;
                    }
                };
                Game.LoadSave._jneHooked = true;
            }

            // buff modifiers hook, set up early
            var setupBuffModifiersEarly = function() {
                if (Game.JNE && Game.JNE.HeavenlyUpgrades && Game.JNE.HeavenlyUpgrades.setupBuffModifiers) {
                    Game.JNE.HeavenlyUpgrades.setupBuffModifiers();
                    return true;
                }
                return false;
            };
            if (!setupBuffModifiersEarly()) {
                // If HU module not loaded yet, retry periodically
                var earlySetupInterval = setInterval(function() {
                    if (setupBuffModifiersEarly()) {
                        clearInterval(earlySetupInterval);
                    }
                }, 100);
                // Stop trying after 10 seconds
                setTimeout(function() { clearInterval(earlySetupInterval); }, 10000);
            }

            // Restore saved open/close states from save file
            _restoreMinigameOpenStates();

            // Register challenge modes (ascension modes 103, 104).
            registerPuzzleChallengeMode();
            registerAccomplishmintMode();
            registerAccomplishmintHooks();

            // Initialize terminal, downline, potions, and clones minigames if enabled
            if (modSettings.enableMinigames) {
                syncTerminalMinigameButtonWithSetting();
                syncDownlineMinigameButtonWithSetting();
                syncPotionsMinigameButtonWithSetting();
                syncClonesMinigameButtonWithSetting();
            }

            // Initial check for all upgrades after achievements are loaded
            var self = this; // Capture reference
            setTimeout(function() {
                // make sure upgrades have proper props, prevents save/load errors
                var modUpgradeNames = getModUpgradeNames ? getModUpgradeNames() : [];
                modUpgradeNames.forEach(function(name) {
                    ensureUpgradeProperties(name);
                });

                self.checkAndUnlockAllUpgrades();
            }, 1000);

            // Hook into the vanilla game's upgrade purchase process to check for newly unlockable upgrades
            var originalBuyFunction = Game.Upgrades.__proto__.buy || Game.Upgrades.__proto__.Buy;
            if (originalBuyFunction) {
                Game.Upgrades.__proto__._jneOriginalBuy = originalBuyFunction;
                Game.Upgrades.__proto__.buy = function() {
                    var result = Game.Upgrades.__proto__._jneOriginalBuy.apply(this, arguments);

                    // Check unlock states after purchase (some upgrades may now be unlockable)
                    setTimeout(function() {
                        self.checkAndUnlockAllUpgrades();
                    }, 50);

                    return result;
                };
            }

            // refresh CookieMonster's cached data so its upgrade/achievement refs don't go stale
            setTimeout(function() {
                if (typeof CM !== 'undefined' && CM.Sim && typeof CM.Sim.CopyData === 'function') {
                    try {
                        CM.Sim.CopyData();
                        console.log('JNE: CookieMonster data refreshed after mod initialization');
                    } catch (e) {
                    }
                }
            }, 1500); // Delay to ensure all async initialization is complete
        },

        // game calls this on save
        save: function() {
            // after a failed load the live state can't be trusted: write back exactly what was loaded
            if (loadFailedSave !== null) return loadFailedSave;
            try {
                var currentTime = Date.now();

                // Combine achievements and lifetime data
                var achievementsData;
                try {
                    achievementsData = JSON.parse(saveAchievementsData());
                } catch (e) {
                    errorLog('mod.saveSystem.save: Error saving achievements data:', e);
                    achievementsData = { achievements: (modSaveData && modSaveData.achievements) || {} };
                }

                // Always save upgrade data (ascension reset is handled separately in handleReincarnate)
                var upgradesData;
                try {
                    upgradesData = JSON.parse(saveUpgradesData());
                } catch (e) {
                    errorLog('mod.saveSystem.save: Error saving upgrades data:', e);
                    upgradesData = { upgrades: (modSaveData && modSaveData.upgrades) || {} };
                }

                var lifetimeDataToSave;
                if (!modInitialized && modSaveData && modSaveData.lifetime) {
                    lifetimeDataToSave = modSaveData.lifetime;
                } else {
                    lifetimeDataToSave = {
                        reindeerClicked: lifetimeData.reindeerClicked || 0,
                        stockMarketAssets: lifetimeData.stockMarketAssets || 0,
                        shinyWrinklersPopped: lifetimeData.shinyWrinklersPopped || 0,
                        clicklersPopped: lifetimeData.clicklersPopped || 0,
                        wrathCookiesClicked: lifetimeData.wrathCookiesClicked || 0,
                        totalCookieClicks: lifetimeData.totalCookieClicks || 0,
                        wrinklersPopped: lifetimeData.wrinklersPopped || 0,
                        elderCovenantToggles: lifetimeData.elderCovenantToggles || 0,
                        pledges: lifetimeData.pledges || 0,
                        godUsageTime: lifetimeData.godUsageTime || {},
                        cookieFishCaught: lifetimeData.cookieFishCaught || 0,
                        bingoJackpotWins: lifetimeData.bingoJackpotWins || 0,
                        lanternsClicked: lifetimeData.lanternsClicked || 0,
                        turkeysCaught: lifetimeData.turkeysCaught || 0,
                        zodiacVisited: lifetimeData.zodiacVisited || '000000000000',
                        lastGardenSacrificeTime: lifetimeData.lastGardenSacrificeTime || 0,
                        seasonalReindeerData: seasonalReindeerData || '000000'
                    };
                }

                //get terminal minigame save string
                var terminalSaveString = '';
                try {
                    terminalSaveString = getTerminalMinigameSaveString();
                } catch (e) {
                    errorLog('mod.saveSystem.save: Error getting terminal save string:', e);
                }

                //get Downline minigame save string
                var downlineMinigameSaveString = '';
                try {
                    downlineMinigameSaveString = getDownlineMinigameSaveString();
                } catch (e) {
                    errorLog('mod.saveSystem.save: Error getting Downline minigame save string:', e);
                }

                //get Potions class minigame save string
                var potionsMinigameSaveString = '';
                try {
                    potionsMinigameSaveString = getPotionsMinigameSaveString();
                } catch (e) {
                    errorLog('mod.saveSystem.save: Error getting Potions minigame save string:', e);
                }

                //get Clone Escape minigame save string
                var clonesMinigameSaveString = '';
                try {
                    clonesMinigameSaveString = getClonesMinigameSaveString();
                } catch (e) {
                    errorLog('mod.saveSystem.save: Error getting Clone Escape minigame save string:', e);
                }

                //get Cookie Age save data
                var cookieAgeData = null;
                try {
                    if (window.CookieAge && window.CookieAge.getSaveData) {
                        cookieAgeData = window.CookieAge.getSaveData();
                    } else if (Game.JNE && Game.JNE.cookieAgeSavedData) {
                        // Fallback: If Cookie Age script is not loaded but we have stashed save data
                        // (e.g., user disabled Cookie Age and never re-enabled), use the stashed data
                        cookieAgeData = Game.JNE.cookieAgeSavedData;
                    }
                } catch (e) {
                    errorLog('mod.saveSystem.save: Error getting Cookie Age save data:', e);
                }
                // Race-condition guard
                if (cookieAgeData === null && Game.JNE && Game.JNE.cookieAgeSavedData) {
                    cookieAgeData = Game.JNE.cookieAgeSavedData;
                }

                //get heavenly upgrades save string
                var heavenlyUpgradesSaveString = '';
                try {
                    heavenlyUpgradesSaveString = getHeavenlyUpgradesSaveString();
                } catch (e) {
                    errorLog('mod.saveSystem.save: Error getting Heavenly Upgrades save string:', e);
                }

                // Snapshot season state for the mod save before the vanilla write may blank it
                var _jneSeasonStateForSave = Object.assign({ lunarZodiac: (Game.JNE && Game.JNE.lunarZodiacLocked) || null }, (Game.JNE && Game.JNE._jneSeasonStateSnapshot) ? Game.JNE._jneSeasonStateSnapshot : {
                    season: Game.season || '',
                    seasonT: Game.seasonT || 0,
                    baseSeason: Game.baseSeason || ''
                });

                // Merge the data
                const combinedData = {
                    version: modVersion,

                    saveTimestamp: currentTime,  // Add timestamp to detect save-before-load cycles
                    upgrades: upgradesData.upgrades || {},
                    achievements: achievementsData.achievements || {},
                    lifetime: lifetimeDataToSave,
                    settings: (!modInitialized && modSaveData && modSaveData.settings) ? modSaveData.settings : modSettings,
                    terminal: terminalSaveString,
                    downlineMinigame: downlineMinigameSaveString,
                    potionsMinigame: potionsMinigameSaveString,
                    clonesMinigame: clonesMinigameSaveString,
                    modTracking: (!modInitialized && modSaveData && modSaveData.modTracking) ? modSaveData.modTracking : {
                        shinyWrinklersPopped: modTracking.shinyWrinklersPopped || 0,
                        templeSwapsTotal: modTracking.templeSwapsTotal || 0,
                        soilChangesTotal: modTracking.soilChangesTotal || 0,
                        godUsageTime: modTracking.godUsageTime || {},
                        currentSlottedGods: modTracking.currentSlottedGods || {},
                        lanternsClicked: modTracking.lanternsClicked || 0,
                        turkeysCaught: modTracking.turkeysCaught || 0,
                        cookieFishCaught: (Game.JNE && Game.JNE.cookieFishCaught) || 0,
                        bingoJackpotWins: (Game.JNE && Game.JNE.bingoJackpotWins) || 0,
                        currentZodiacStartTime: modTracking.currentZodiacStartTime || 0
                    },
                    // Persist Cookie Age progress regardless of toggle state
                    cookieAge: cookieAgeData,
                    // Persist Heavenly Upgrades data
                    heavenlyUpgrades: heavenlyUpgradesSaveString,
                    // Persist mod season state so it can be restored after the mod registers, sanitized to ''
                    seasonState: _jneSeasonStateForSave,
                    // Persist active challenge modes
                    challengeMode: puzzleModeActive ? PUZZLE_MODE_ID : (accomplishmintActive ? ACCOMPLISHMINT_ID : 0),
                    accomplishmintEndTime: accomplishmintActive ? accomplishmintEndTime : 0,
                    accomplishmintWon: accomplishmintActive ? Object.keys(accomplishmintWon) : [],
                    accomplishmintBest: accomplishmintBest,
                    // live run state so a reload resumes the run instead of restarting it
                    challengeRun: (Game.JNE && Game.JNE._challengeRunSave) || null,
                    accomplishmintLastLumpT: accomplishmintActive ? accomplishmintLastLumpT : 0,
                    lumpDiag: lumpDiagForSave(),
                    // Pre-challenge snapshot so a reload never loses the player's real achievements
                    accomplishmintPreSnap: (accomplishmintActive && accomplishmintSnapshot) ? accomplishmintSnapshot.achievements : null,
                    accomplishmintPreMinigames: (accomplishmintActive && accomplishmintSnapshot) ? accomplishmintSnapshot.minigames : null,
                    puzzlePreRun: (puzzleModeActive && puzzleSnapshot && puzzleSnapshot.lifetime) ? { lifetime: puzzleSnapshot.lifetime, modTracking: puzzleSnapshot.modTracking } : null
                };

                // Use compression to reduce save file size by ~50%
                var saveString = compressSaveData(combinedData);

                // Emit save event for any integrations
                try {
                    if (Game.emit) {
                        Game.emit('save', { modName: modName, modVersion: modVersion });
                    }
                } catch (e) {
                    errorLog('mod.saveSystem.save: Error emitting save event:', e);
                }

                if (typeof saveString !== 'string') {
                    errorLog('mod.saveSystem.save: ERROR: saveString is not a string, type:', typeof saveString);
                    saveString = JSON.stringify({ version: modVersion, upgrades: {}, achievements: {}, lifetime: {} });
                }
                return saveString;
            } catch (e) {
                // return minimal save data so vanilla saves don't break
                errorLog('mod.saveSystem.save: CRITICAL ERROR in save function:', e);
                try {
                    // minimal valid save data, so vanilla save can still complete
                    const minimalData = {
                        version: modVersion,
                        upgrades: {},
                        achievements: {},
                        lifetime: {}
                    };
                    return JSON.stringify(minimalData);
                } catch (e2) {
                    // If even minimal save fails, return empty string (mod data will be lost but game save will work)
                    errorLog('mod.saveSystem.save: CRITICAL ERROR creating minimal save:', e2);
                    return '';
                }
            }
        },

        // game calls this on load
        load: function(str) {
            // a cut-off paste into a running game: keep the live progress, which is the only good copy this session
            if (modInitialized && str && str.trim() !== '' && str !== '{}' && !isParsableSave(str)) {
                showLoadFailedAlert('paste', String(str).length);
                return;
            }
            if (Game.permanentUpgrades) for (var psi = 5; psi < Game.permanentUpgrades.length; psi++) Game.permanentUpgrades[psi] = -1;
            modLoadInvoked = true;
            loadFailedSave = null; // every load attempt starts unfrozen, the catch below re-freezes on failure
            carriedSaveIds = { a: [], u: [], cu: [] };

            //  Savescum safety: cancel any in-flight continueModInitialization
            if (pendingInitTimerId !== null) {
                clearTimeout(pendingInitTimerId);
                pendingInitTimerId = null;
            }
            // Reset initialized flag so check hooks don't award achievements against
            // partially-reset achievement state during the 100ms loading window.
            modInitialized = false;
            // Block saves unconditionally for the duration of this load cycle.
            if (!Game.JNE) Game.JNE = {};
            Game.JNE.isLoadingFromSave = true;

            // Emit load event for any integrations
            if (Game.emit) {
                Game.emit('load', { modName: modName, modVersion: modVersion });
            }

            var minigameSavesApplied = false, loadedModData = null;
            // Skip loading saved data in reset mode to maintain clean state
            try {
                if (!str || str.trim() === '' || str === '{}') {
                    modSaveData = { upgrades: {} };
                    setTerminalMinigameSave('');
                    setDownlineMinigameSave('');
                    setPotionsMinigameSave('');
                    setClonesMinigameSave('');
                    setHeavenlyUpgradesSave('');
                    checkAndShowInitialChoice();
                    return;
                }

                // a block that won't parse (cut off by a paste, Excel's 32,767 cell cap) must freeze, not load as empty
                try { JSON.parse(str); } catch (parseErr) {
                    var unreadable = new Error('mod save is not valid JSON (' + str.length + ' chars, possibly truncated): ' + parseErr.message);
                    unreadable.unreadableSave = true;
                    throw unreadable;
                }

                // decompress (handles old + new formats)
                const modData = decompressSaveData(str);
                loadedModData = modData;
                noteLumpDiag(modData && modData.lumpDiag, !!(modData && modData.challengeMode));

                // Validate save data BEFORE resetting anything
                if (!modData) {
                    debugLog('mod.saveSystem.load: failed to decompress save data, aborting load');
                    modSaveData = { upgrades: {} };
                    setTerminalMinigameSave('');
                    setDownlineMinigameSave('');
                    setPotionsMinigameSave('');
                    setClonesMinigameSave('');
                    setHeavenlyUpgradesSave('');
                    checkAndShowInitialChoice();
                    return;
                }

                // Stash Cookie Age save for deferred application after Cookie Age initializes
                if (!Game.JNE) Game.JNE = {};
                Game.JNE.cookieAgeSavedData = (modData && modData.cookieAge) ? modData.cookieAge : null;


                // do we have any meaningful data?
                const hasData = modData && (
                    (modData.upgrades && Object.keys(modData.upgrades).length > 0) ||
                    (modData.achievements && Object.keys(modData.achievements).length > 0) ||
                    (modData.lifetime && Object.keys(modData.lifetime).length > 0) ||
                    (modData.modTracking && Object.keys(modData.modTracking).length > 0) ||
                    (modData.settings && Object.keys(modData.settings).length > 0) ||
                    (typeof modData.terminal === 'string' && modData.terminal.length > 0) ||
                    (typeof modData.downlineMinigame === 'string' && modData.downlineMinigame.length > 0) ||
                    (typeof modData.potionsMinigame === 'string' && modData.potionsMinigame.length > 0) ||
                    (typeof modData.clonesMinigame === 'string' && modData.clonesMinigame.length > 0)
                );

                if (!hasData) {
                    debugLog('mod.saveSystem.load: no meaningful data');
                    // Keep existing Downline minigame cache as-is; there is nothing new to restore.
                    setTerminalMinigameSave('');
                    setClonesMinigameSave('');
                    setHeavenlyUpgradesSave('');
                    // Delay clearing isLoadingFromSave to match the main path
                    setTimeout(function() {
                        if (Game.JNE) Game.JNE.isLoadingFromSave = false;
                    }, 1000);
                    return;
                }

                // full reset, rebuild from save data
                debugLog('mod.saveSystem.load: performing complete reset of all mod data');

                // Reset ALL mod achievements to unwon state first
                if (modAchievementNames) {
                        modAchievementNames.forEach(achievementName => {
                            if (Game.Achievements[achievementName]) {
                                Game.Achievements[achievementName].won = 0;
                                Game.Achievements[achievementName]._restoredFromSave = false;
                                // Also update the by-id version if it exists
                                if (Game.AchievementsById[achievementName]) {
                                    Game.AchievementsById[achievementName].won = 0;
                                    Game.AchievementsById[achievementName]._restoredFromSave = false;
                                }
                            }
                        });
                    }

                    // Reset lifetime data to default state first
                    lifetimeData = {
                        reindeerClicked: 0,
                        stockMarketAssets: 0,
                        shinyWrinklersPopped: 0,
                        clicklersPopped: 0,
                        wrathCookiesClicked: 0,
                        totalCookieClicks: 0,
                        wrinklersPopped: 0,
                        elderCovenantToggles: 0,
                        pledges: 0,
                        cookieFishCaught: 0,
                        bingoJackpotWins: 0,
                        lastGardenSacrificeTime: 0,
                        godUsageTime: {},
                        lanternsClicked: 0,
                        turkeysCaught: 0,
                        zodiacVisited: '000000000000'
                    };
                    window.JNE_lifetimeData = lifetimeData;

                    // Reset mod tracking data to default state first
                    modTracking = {
                        shinyWrinklersPopped: 0,
                        previousWrinklerStates: {},
                        templeSwapsTotal: 0,
                        soilChangesTotal: 0,
                        godUsageTime: {},
                        currentSlottedGods: {},
                        pledges: 0,
                        reindeerClicked: 0,
                        cookieClicks: 0,
                        previousTempleSwaps: 0,
                        previousSoilType: null,
                        spellCastTimes: [],
                        bankSextupledByWrinkler: false
                    };

                    // Store save data for initialization
                    modSaveData = modData;

                    applyMinigameSaves(modData);
                    minigameSavesApplied = true;
                    if (typeof modData.heavenlyUpgrades !== 'undefined') {
                        setHeavenlyUpgradesSave(modData.heavenlyUpgrades);
                    } else {
                        setHeavenlyUpgradesSave('');
                    }
                    debugLog('mod.saveSystem.load: stored save data for initialization');


                    // Load settings FIRST before recreating upgrades
                    if (modData.settings) {
                        Object.keys(modData.settings).forEach(key => {
                            if (key in modSettings) {
                                modSettings[key] = modData.settings[key];
                            }
                        });

                        // Apply settings to Game.JNE mirrors; modSettings are already populated above
                        if (modSettings.enableMinigames !== undefined) {
                            Game.JNE.enableMinigames = modSettings.enableMinigames;
                            Game.JNE.enableJSMiniGame = modSettings.enableMinigames;
                            Game.JNE.enableDownlineMinigame = modSettings.enableMinigames;
                            Game.JNE.enablePotionsMinigame = modSettings.enableMinigames;
                            Game.JNE.enableClonesMinigame = modSettings.enableMinigames;
                        }
                        if (modSettings.enableCookieAge !== undefined) {
                            Game.JNE.enableCookieAge = modSettings.enableCookieAge;
                        }
                        // mark that we're loading from save so welcome audio doesn't play before the setting is restored
                        Game.JNE.enableCookieAgeFromSave = true;
                    }

                    if (modSettings.enableHeavenlyUpgrades && !heavenlyUpgradesScriptLoaded &&
                        !document.querySelector('script[src*="heavenlyUpgrades.js"]')) {
                        var earlyScript = document.createElement('script');
                        earlyScript.src = heavenlyUpgradesScriptUrl + '?v=' + Date.now();
                        earlyScript.async = true;
                        earlyScript.onload = function() { heavenlyUpgradesScriptLoaded = true; };
                        document.head.appendChild(earlyScript);
                    }

                    // Suppress CPS recalculation during upgrade recreation to prevent spikes
                    var previousRecalculateGains = Game.recalculateGains;
                    Game.recalculateGains = 0;

                    //Delete everything and recreate from save data only
                    recreateUpgradesFromSaveOnly();

                    // Recalculate Game.UpgradesOwned to include mod upgrades
                    recalculateUpgradesOwned();

                    // Restore recalculate flag and force one clean calculation after everything is stable
                    Game.recalculateGains = previousRecalculateGains;
                    if (Game.CalculateGains) { Game.CalculateGains(); }

                    // init after a small delay, so save data is stable
                    pendingInitTimerId = setTimeout(() => {
                        pendingInitTimerId = null;
                        continueModInitialization();
                    }, 100);

                    debugLog('mod.saveSystem.load: modSaveData.achievements exists:', !!modSaveData.achievements);
                    // RESTORE: Save data is the sole source of truth (reset already done above)
                    if (modSaveData.achievements) restoreSavedAchievements(modSaveData.achievements);

                    // Clear _restoredFromSave flag for all achievements so they can be earned normally during gameplay
                    if (modAchievementNames) {
                        modAchievementNames.forEach(achievementName => {
                            if (Game.Achievements[achievementName]) {
                                Game.Achievements[achievementName]._restoredFromSave = false;
                                if (Game.AchievementsById[achievementName]) {
                                    Game.AchievementsById[achievementName]._restoredFromSave = false;
                                }
                            }
                        });
                        debugLog('mod.saveSystem.load: cleared _restoredFromSave flags for all achievements');
                    }

                    if (modData.lifetime) {
                        lifetimeData = Object.assign(lifetimeData, modData.lifetime);
                        debugLog('mod.saveSystem.load: restored lifetime data from save');
                    }

                    if (modData.lifetime && modData.lifetime.seasonalReindeerData) {
                        seasonalReindeerData = modData.lifetime.seasonalReindeerData;
                        // pad on the right so future seasons can be added
                        while (seasonalReindeerData.length < 6) {
                            seasonalReindeerData += '0';
                        }
                        debugLog('mod.saveSystem.load: restored seasonalReindeerData from save:', seasonalReindeerData);
                    } else if (modSaveData.achievements) {
                        // pre-0.6.7 save format, safe to remove after June 2027: migrate old seasonal reindeer achievements to bit string
                        var oldAchievements = {
                            "Cupid's Reindeer": 0,      // valentines
                            "Business Reindeer": 1,     // fools
                            "Bundeer": 2,               // easter
                            "Ghost Reindeer": 3         // halloween
                        };
                        var chars = seasonalReindeerData.split('');
                        for (var oldName in oldAchievements) {
                            if (modSaveData.achievements[oldName] && modSaveData.achievements[oldName].won > 0) {
                                var idx = oldAchievements[oldName];
                                chars[idx] = '1';
                                debugLog('mod.saveSystem.load: migrated old achievement', oldName, 'to bit', idx);
                            }
                        }
                        seasonalReindeerData = chars.join('');
                        debugLog('mod.saveSystem.load: migrated seasonalReindeerData:', seasonalReindeerData);
                    }

                    if (modData.modTracking) {
                        modTracking = Object.assign(modTracking, modData.modTracking);
                        debugLog('mod.saveSystem.load: restored modTracking data from save');
                    }

                } catch (error) {
                    console.error('[JNE Error] Error loading mod save data:', error);
                    debugLog('mod.saveSystem.load: error loading save data:', error);
                    // never fall back to empty defaults: restore from the parsed save and freeze the mod save
                    recoverFromFailedLoad(str, loadedModData, minigameSavesApplied, !!(error && error.unreadableSave));
                    if (pendingInitTimerId !== null) clearTimeout(pendingInitTimerId); // the normal path may have queued one already
                    pendingInitTimerId = setTimeout(function() {
                        pendingInitTimerId = null;
                        continueModInitialization();
                    }, 0);
                }

            debugLog('mod.saveSystem.load: end');
        },

        checkAndUnlockAllUpgrades: function() {
            // THROTTLING: Prevent this from running too frequently to avoid store flashing
            var now = Date.now();
            if (this._lastUnlockCheck && (now - this._lastUnlockCheck) < 500) {
                return; // Skip if called within last 500ms
            }
            this._lastUnlockCheck = now;

            //  Only check MOD upgrades, never touch vanilla upgrades
            // all mod upgrade names, so we only touch our own
            var modUpgradeNamesList = getModUpgradeNames();
            var modUpgradeNamesSet = {};
            for (var idx = 0; idx < modUpgradeNamesList.length; idx++) {
                modUpgradeNamesSet[modUpgradeNamesList[idx]] = true;
            }

            // Check Order upgrades first (they have special logic)
            var orderUpgrades = [
                'Order of the Golden Crumb',
                'Order of the Impossible Batch',
                'Order of the Shining Spoon',
                'Order of the Cookie Eclipse',
                'Order of the Enchanted Whisk',
                'Order of the Eternal Cookie'
            ];

            var unlockChanged = false;
            var unlockChanges = [];

            // Check Order upgrades
            for (var i = 0; i < orderUpgrades.length; i++) {
                var upgradeName = orderUpgrades[i];
                var upgrade = Game.Upgrades ? Game.Upgrades[upgradeName] : null;

                // SAFETY: Ensure this is actually a mod upgrade
                if (!upgrade || !modUpgradeNamesSet[upgradeName]) {
                    continue;
                }

                if (typeof upgrade.unlockCondition !== 'function') {
                    continue;
                }

                var orderShouldUnlock = false;
                try {
                    orderShouldUnlock = !!upgrade.unlockCondition();
                } catch (orderError) {
                    orderShouldUnlock = false;
                }

                if (applyUnlockState(upgradeName, orderShouldUnlock, unlockChanges, 'order')) {
                    unlockChanged = true;
                }
            }

            // Check all other upgrades with unlock conditions
            for (var i = 0; i < modUpgradeNamesList.length; i++) {
                var upgradeName = modUpgradeNamesList[i];
                var upgrade = Game.Upgrades ? Game.Upgrades[upgradeName] : null;

                // Skip Order upgrades (already handled above) and coupons (unlocked when found, restored on load)
                if (!upgrade || upgradeName.startsWith('Order of the ') || upgrade._coupon) {
                    continue;
                }

                // some added safety
                if (!modUpgradeNamesSet[upgradeName] && typeof upgrade.unlockCondition !== 'function') {
                    continue;
                }

                var shouldUnlockUpgrade = false;

                if (upgrade.bought > 0) {
                    shouldUnlockUpgrade = true;
                } else {
                    try {
                        shouldUnlockUpgrade = !!upgrade.unlockCondition();
                    } catch (upgradeError) {
                        shouldUnlockUpgrade = false;
                    }
                }

                if (applyUnlockState(upgradeName, shouldUnlockUpgrade, unlockChanges, 'upgrade')) {
                    unlockChanged = true;
                }
            }

            // Refresh store ONLY when upgrades actually changed unlock state
            if (unlockChanged) {
                Game.storeToRefresh = 1;
                Game.RebuildUpgrades();
            }
        }
    });

    // Initialize achievements and other mod features
    function initAchievements() {
        if (achievementsCreated) {return;}

        // Create building achievements
        for (var buildingName in Game.ObjectsById) {
            var building = Game.ObjectsById[buildingName];
            if (!building || !building.single) continue;

            var lookupName = building.bsingle || building.single;
            var buildingData = achievementData.buildings[lookupName] ||
                             achievementData.buildings[lookupName.toLowerCase()] ||
                             achievementData.buildings[building.single] ||
                             achievementData.buildings[building.single.toLowerCase()] ||
                             achievementData.buildings[buildingName] ||
                             achievementData.buildings[buildingName.toLowerCase()];

            if (!buildingData) continue;

            if (!buildingData.orders) continue;
            createBuildingAchievements(buildingName, buildingData.names, buildingData.thresholds, 0, null, buildingData.customIcons, buildingData.orders);
        }

        // Create other achievements
        for (var type in achievementData.other) {
            var data = achievementData.other[type];

            // seasonalReindeer is created by createSeasonalReindeerAchievements below
            if (!data.orders || type === 'seasonalReindeer') continue;
            for (var i = 0; i < data.names.length; i++) {
                    var actualRequirementType = (type === 'completionism') ? data.thresholds[i] : type;
                    var requirement = createRequirementFunction(actualRequirementType, data.thresholds[i]);
                    var icon = data.customIcons && data.customIcons[i] ? data.customIcons[i] : null;
                    var desc = data.descs[i];
                    if (typeof desc === 'function') desc = desc(data.thresholds[i], i);
                    else if (typeof data.descs === 'function') desc = data.descs(data.thresholds[i], i);
                    createAchievement(
                        data.names[i],
                        desc,
                        icon,
                        data.orders[i],
                        requirement
                    );
            }
        }

        createSeasonalReindeerAchievements();
        setExtraSeasonAchievements(true);
        createLanternShimmerType();
        createTurkeyShimmerType();

        var levelAchievements = window.JNEData ? window.JNEData.levelAchievements : [];

        var buildingToSpriteIndex = {
                'Cursor': 0, 'Grandma': 1, 'Farm': 2, 'Mine': 3, 'Factory': 4,
                'Shipment': 5, 'Alchemy lab': 6, 'Portal': 7, 'Time machine': 8,
                'Antimatter condenser': 9, 'Prism': 10, 'Bank': 11, 'Temple': 12,
                'Wizard tower': 13, 'Chancemaker': 14, 'Fractal engine': 15,
                'Javascript console': 16, 'Idleverse': 17, 'Cortex baker': 18, 'You': 19
            };
        for (var i = 0; i < levelAchievements.length; i++) {
            var ach = levelAchievements[i];
            var spriteIndex = buildingToSpriteIndex[ach.building] || 0;

                createAchievement(
                    ach.level15,
                    "Reach level <b>15</b> " + Game.Objects[ach.building].plural + ".",
                    JNE.icon(spriteIndex, 19, 'custom'),
                    ach.level15Order,
                    (function(buildingName) {
                        return function() {
                            var building = Game.Objects[buildingName];
                            return building && building.level >= 15;
                        };
                    })(ach.building)
                );

                createAchievement(
                    ach.level20,
                    "Reach level <b>20</b> " + Game.Objects[ach.building].plural + ".",
                    JNE.icon(spriteIndex, 20, 'custom'),
                    ach.level20Order,
                    (function(buildingName) {
                        return function() {
                            var building = Game.Objects[buildingName];
                            return building && building.level >= 20;
                        };
                    })(ach.building)
                );
        }

        // Create  production achievements
        var productionAchievements = window.JNEData ? window.JNEData.productionAchievements : [];

        for (var i = 0; i < productionAchievements.length; i++) {
            var ach = productionAchievements[i];
            var building = Game.Objects[ach.building];
                if (!building) {
                    continue;
                }

                // Use the actual vanilla thresholds from data.js
                var vanillaThresholds = window.JNEData ? window.JNEData.vanillaThresholds : {};

                var vanillaExponent = vanillaThresholds[ach.building];
                if (vanillaExponent === undefined) {
                    vanillaExponent = building.n + 40; // safety
                }

                var vanillaBaseN = vanillaExponent;

                // Map building names to custom sprite sheet indices
                var buildingToSpriteIndex = {
                    'Cursor': 0, 'Grandma': 1, 'Farm': 2, 'Mine': 3, 'Factory': 4,
                    'Shipment': 5, 'Alchemy lab': 6, 'Portal': 7, 'Time machine': 8,
                    'Antimatter condenser': 13, 'Prism': 14, 'Bank': 15, 'Temple': 16,
                    'Wizard tower': 17, 'Chancemaker': 18, 'Fractal engine': 19,
                    'Javascript console': 20, 'Idleverse': 21, 'Cortex baker': 22, 'You': 23
                };
                var spriteIndex = buildingToSpriteIndex[ach.building] || building.n;

                // Create production achievements for tiers 4, 5, and 6
                var tiers = [
                    { name: ach.tier4Name, desc: ach.tier4Desc, spriteY: 21, orderOffset: 0.00001, thresholdOffset: 17, order: ach.tier4Order },
                    { name: ach.tier5Name, desc: ach.tier5Desc, spriteY: 22, orderOffset: 0.00002, thresholdOffset: 20, order: ach.tier5Order },
                    { name: ach.tier6Name, desc: ach.tier6Desc, spriteY: 23, orderOffset: 0.00003, thresholdOffset: 23, order: ach.tier6Order }
                ];

                tiers.forEach(function(tier) {
                    var threshold = Math.pow(10, vanillaBaseN + tier.thresholdOffset);
                createAchievement(
                        tier.name,
                        tier.desc,
                        JNE.icon(spriteIndex, tier.spriteY, 'custom'),
                        tier.order,
                    (function(buildingName, threshold) {
                        return function() {
                            return Game.Objects[buildingName] &&
                                   Game.Objects[buildingName].totalCookies >= threshold;
                        };
                        })(ach.building, threshold)
                    );
                });
        }

        var beyondLeaderboardAchievement = createAchievement(
            'Beyond the Leaderboard',
            'Just Natural Expansion has been used outside of Leaderboard/Competition mode.',
            [26, 30],
            10000.25,
            null
        );

        beyondLeaderboardAchievement.pool = 'shadow';

        createAchievement(
            'In the Shadows',
            'Unlock all vanilla shadow achievements, except that one.<q>You know the one I meant.</q>',
            [17, 5], // Custom icon
            400000.2, // Order as requested
            function() {
                // List of required vanilla shadow achievements (watch hyphens because that broke things and took forever to find)
                var requiredAchievements = window.JNEData ? window.JNEData.vanillaShadowAchievements : [];

                for (var i = 0; i < requiredAchievements.length; i++) {
                    var achievementName = requiredAchievements[i];
                    var achievement = Game.Achievements[achievementName];
                    if (!achievement || !achievement.won) {
                        return false; // Missing achievement, don't award
                    }
                }

                // we let the user have cheated cookies taste awful here even though the tooltip says they cant
                return true;
            },
            [17, 5] // Custom icon
        );

        createAchievement('Bring me everything', 'Collect a wrath cookie, golden cookie, reindeer, turkey, lantern, cookie fish, reagent, burst a wrinkler, clickler, and shiny wrinkler, as well as gain a sugar lump, all within 11 seconds.', JNE.icon(34, 3, 'main'), 400000.3, null);
        createAchievement('It goes on and on my friend', 'Get a cookie chain to last 66 cookies.', JNE.icon(8, 0, 'main'), 400000.4, null);
        createAchievement('Are we there yet?', 'Release the fractal engine minigame with 5 boredom active.', JNE.icon(29, 1, 'main'), 400000.5, null);
        createAchievement('Clone Clone Authentic Clone', 'Solve the hardest tier Clone Escape puzzle with no hints and no errors within 3 minutes.', JNE.icon(4, 17, 'custom'), 400000.6, null);
        createAchievement('Nonuple casting', 'Cast Force the Hand of Fate <b>nine times</b> within <b>15 seconds</b>. Success or backfire does not matter.', JNE.icon(18, 17, 'custom'), 400000.7, null);
        createAchievement('Golden worms', 'Have 14 shiny wrinklers at once.', JNE.icon(19, 27, 'custom'), 400000.8, null);

        // Heavenly-driven achievements: owned-state checks against Game.Upgrades (heavenly ones carry _heavenlyUpgrade).
        var ownsAllHeavenly = function(prefix) {
            var n = 0;
            for (var k in Game.Upgrades) {
                var u = Game.Upgrades[k];
                if (!u._heavenlyUpgrade || (prefix && k.indexOf(prefix) !== 0)) continue;
                n++;
                if (!u.bought) return false;
            }
            return n > 0;
        };
        createAchievement('How to fully train your dragon', "Unlock Krumblor's third aura slot.", JNE.icon(30, 12, 'main'), 25000.223, function() {
            return !!(Game.JNE.dragonSlot3 && Game.JNE.dragonSlot3.unlocked);
        });
        createAchievement('Discovery found discovery eliminated', 'Burst your first Clickler.', JNE.icon(14, 27, 'custom'), 21000.18, createRequirementFunction('clickler', 1));
        createAchievement('Charles Darwin', 'Burst 66 Clicklers.', JNE.icon(16, 27, 'custom'), 21000.19, createRequirementFunction('clickler', 66));
        createAchievement("Thats rather unfortunate", 'Own all of the Unfortunate Cookies.', JNE.icon(16, 16, 'custom'), 33000.457, function() {
            return ownsAllHeavenly('Unfortunate #');
        });
        createAchievement('Completionist is next to godliness', 'Own all <b>279</b> heavenly upgrades.', JNE.icon(15, 18, 'custom'), 6001.599, function() {
            var n = 0;
            for (var k in Game.Upgrades) {
                if (Game.Upgrades[k].pool !== 'prestige') continue;
                n++;
                if (!Game.Upgrades[k].bought) return false;
            }
            return n >= 279;
        });

        checkAndMarkBeyondTheLeaderboard();

        // Mark achievements as created to prevent recreation
        achievementsCreated = true;
        debugLog('initAchievements: completed, achievementsCreated flag set');

        // Force recalculation of Game.AchievementsOwned after achievements are created/restored
        if (Game.Achievements) {
            var newAchievementsOwned = 0;
            for (var achName in Game.Achievements) {
                var ach = Game.Achievements[achName];
                if (ach && ach.won && ach.pool !== 'shadow') {
                    newAchievementsOwned++;
                }
            }
            Game.AchievementsOwned = newAchievementsOwned;
        }
    }

    // vanilla achievements in the normal pool (shadow and dungeon ones excluded), the same count the star awards on
    var VANILLA_STAR_NEEDED = 622;
    function countVanillaStarOwned() {
        var owned = 0;
        for (var i in Game.AchievementsById) {
            var me = Game.AchievementsById[i];
            if (me && me.vanilla == 1 && me.pool === 'normal' && me.won) owned++;
        }
        return owned;
    }

    function updateVanillaStarFlavor() {
        var star = Game.Achievements['Vanilla Star'];
        if (!star) return;
        if (!star._jneFlavorTemplate) star._jneFlavorTemplate = star.desc;
        // the shadow-deep six only count once "Into the shadowy deep" is owned; Beyond the Leaderboard never counts
        var shadowDeepOn = !!Game.Has(SHADOW_DEEP_UPGRADE);
        var left = modAchievementNames.filter(function(n) {
            var a = Game.Achievements[n];
            return a && !a.won && n !== 'Beyond the Leaderboard' && (shadowDeepOn || SHADOW_DEEP_NAMES.indexOf(n) === -1);
        }).length;
        var text = left > 0 ? 'Now just ' + left + ' more to go.' : 'OMG you have done it.';
        if (star._jneFlavorText === text) return;
        star._jneFlavorText = text;
        star.desc = star.baseDesc = star.ddesc = star._jneFlavorTemplate.replace('{remaining}', text);
    }

    function checkModAchievements() {
        if (!Game || !Game.Achievements || Game.OnAscend || (Game.JNE && Game.JNE.isLoadingFromSave)) return;

        // Check all mod achievements using authoritative list
        if (modAchievementNames.length) {
            modAchievementNames.forEach(function(achievementName) {
                var ach = Game.Achievements[achievementName];
                if (!ach || !ach.requirement || ach.won) {
                    return;
                }

                try {
                    if (ach.requirement()) {
                        markAchievementWon(ach.name);
                    }
                } catch (e) {
                    console.warn('Error checking achievement requirement:', ach.name, e);
                }
            });
        }

        // Also check forfeited achievements in the regular check loop
        if (achievementData && achievementData.other && achievementData.other.forfeited) {
            var forfeitedData = achievementData.other.forfeited;
            for (var i = 0; i < forfeitedData.names.length; i++) {
                var achievementName = forfeitedData.names[i];
                var achievement = Game.Achievements[achievementName];
                if (achievement && !achievement.won && (Game.cookiesReset || 0) >= forfeitedData.thresholds[i]) {
                    markAchievementWon(achievementName);
                }
            }
        }

     // Check garden seeds time achievement
    if (Game.startDate) {
        var plantCount = countGardenPlants();

        if (plantCount.unlocked >= plantCount.total && lifetimeData.lastGardenSacrificeTime) {
            var currentTime = Date.now();
            var timeElapsed = currentTime - lifetimeData.lastGardenSacrificeTime;
            var fiveDaysInMs = 5 * 24 * 60 * 60 * 1000;

            if (timeElapsed <= fiveDaysInMs) {
                var achievementName = 'I feel the need for seed';
                if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                    markAchievementWon(achievementName);
                }
            }
        }
    }

        // Check stock market achievements
        if (Game.Objects['Bank'] && Game.Objects['Bank'].minigame && Game.Objects['Bank'].minigame.brokers !== undefined) {
            var brokers = Game.Objects['Bank'].minigame.brokers || 0;
            if (brokers >= 100) {
                var achievementName = 'Broiler room';
                if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                    markAchievementWon(achievementName);
                }
            }
        }

        // Check hardercorest achievement
        if ((Game.ascensionMode == 1 || Game.resets == 0)) {
            if (Game.cookiesEarned >= 3e9 && Game.cookieClicks <= 0 && Game.UpgradesOwned <= 0) {
                var achievementName = 'Hardercorest';
                if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                    markAchievementWon(achievementName);
                }
            }
        }

        // Check hardercorest-er achievement
        if ((Game.ascensionMode == 1 || Game.resets == 0)) {
            if (Game.cookiesEarned >= 1e9) {
                if (Game.cookieClicks <= 20) {
                    let totalBuildingsOwned = 0;
                    for (let buildingName in Game.Objects) {
                        totalBuildingsOwned += Game.Objects[buildingName].amount || 0;
                    }

                    if (totalBuildingsOwned <= 20) {
                        if ((Game.UpgradesOwned || 0) <= 20) {
                            // Check no buildings sold this run
                            if (Game.JNE.getBuildingsSoldTotal() <= 0) {
                                var achievementName = 'Hardercorest-er';
                                if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                                    markAchievementWon(achievementName);
                                }
                            }
                        }
                    }
                }
            }
        }

        // Check hardcore no heavenly chips achievement
        if (!Game.Has('Heavenly chip secret')) {
            if (Game.JNE.getBuildingsSoldTotal() <= 0) {
                var allBuildingsHave333 = true;
                for (var buildingName in Game.Objects) {
                    var building = Game.Objects[buildingName];
                    if (!building || building.amount < 333) {
                        allBuildingsHave333 = false;
                        break;
                    }
                }

                if (allBuildingsHave333) {
                    var achievementName = 'We don\'t need no heavenly chips';
                    if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                        markAchievementWon(achievementName);
                    }
                }
            }
        }

        // Check hardcore final countdown achievement
        if ((Game.ascensionMode == 1 || Game.resets == 0)) {
            if (Game.JNE.getBuildingsSoldTotal() <= 0) {
                // Check if either Final Countdown set is satisfied
                if (checkFinalCountdownAchievement()) {
                    var achievementName = 'The Final Countdown';
                    if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                        markAchievementWon(achievementName);
                    }
                }
            }
        }

        // Check hardcore no kittens achievement (no kittens of any type)
        if ((Game.ascensionMode == 1 || Game.resets == 0)) {
            if ((Game.cookiesPsRaw || 0) >= 1e9) {
                var hardcoreKittenCounts = getKittenOwnershipCounts();
                if ((hardcoreKittenCounts.vanillaOwned + hardcoreKittenCounts.modOwned) === 0) {
                    var achievementName = 'Really more of a dog person';
                    if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                        markAchievementWon(achievementName);
                    }
                }
            }
        }

        // Check all buildings level 10 achievement
        var allBuildingsLevel10 = true;
        for (var buildingName in Game.Objects) {
            var building = Game.Objects[buildingName];
            if (!building || building.level < 10) {
                allBuildingsLevel10 = false;
                break;
            }
        }
        if (allBuildingsLevel10) {
            var achievementName = 'Have your sugar and eat it too';
            if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                markAchievementWon(achievementName);
            }
        }

        // Check season switches achievement
        var seasonUses = Game.seasonUses || 0;
        if (seasonUses >= 50) {
            var achievementName = 'Calendar Abuser';
            if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                markAchievementWon(achievementName);
            }
        }

        // Check vanilla achievements achievement
        if (countVanillaStarOwned() >= VANILLA_STAR_NEEDED) {
            var achievementName = 'Vanilla Star';
            if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                markAchievementWon(achievementName);
            }
        }

        updateVanillaStarFlavor();

        // Check botanical perfection achievement
        if (Game.Objects['Farm'] && Game.Objects['Farm'].minigame) {
            var M = Game.Objects['Farm'].minigame;
            var maturePlantTypes = {};

            // Check each plot for mature plants
            if (M.plot && M.plantsById) {
                // Garden uses M.plot[y][x] structure where plot[y][x][0] is plant ID
                for (var y = 0; y < 6; y++) {
                    for (var x = 0; x < 6; x++) {
                        if (M.plot[y][x][0] >= 1) {
                            var plantId = M.plot[y][x][0] - 1;
                            // Only count vanilla plants (first 34 plants, IDs 0-33)
                            // This excludes mod plants and future-proofs against other mods
                            if (plantId < 34) {
                                var plant = M.plantsById[plantId];
                                var plantAge = M.plot[y][x][1];
                                var isMature = plantAge >= plant.mature;

                                if (plant && isMature) {
                                    var plantName = plant.name;
                                    if (plantName && !maturePlantTypes[plantName]) {
                                        maturePlantTypes[plantName] = true;
                                    }
                                }
                            }
                        }
                    }
                }
            }
            // Count unique mature plant types (vanilla only)
            var uniqueMatureTypes = Object.keys(maturePlantTypes).length;

            if (uniqueMatureTypes >= 34) {
                var achievementName = 'Botanical Perfection';
                if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                    markAchievementWon(achievementName);
                }
            }
        }

        // Check temple swaps achievements
        var templeSwaps = modTracking.templeSwapsTotal || 0;
        if (templeSwaps >= 100) {
            var achievementName = 'Faithless Loyalty';
            if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                markAchievementWon(achievementName);
            }
        }

        // Check soil changes achievement
        var soilChanges = modTracking.soilChangesTotal || 0;
        if (soilChanges >= 100) {
            var achievementName = 'Fifty Shades of Clay';
            if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                markAchievementWon(achievementName);
            }
        }

        // Check buildings sold achievements
        var buildingsSoldTotal = Game.JNE.getBuildingsSoldTotal();

        if (buildingsSoldTotal >= 25000) {
            var achievementName = 'Asset Liquidator';
            if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                markAchievementWon(achievementName);
            }
        }

        if (buildingsSoldTotal >= 50000) {
            var achievementName = 'Flip City';
            if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                markAchievementWon(achievementName);
            }
        }

        if (buildingsSoldTotal >= 100000) {
            var achievementName = 'Ghost Town Tycoon';
            if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                markAchievementWon(achievementName);
            }
        }

        var tickerClicks = Game.TickerClicks || 0;
        if (tickerClicks >= 1000) {
            var achievementName = 'News ticker addict';
            if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                markAchievementWon(achievementName);
            }
        }

        // Check wrath cookie achievements
        var lifetimeWrathCookies = Game.JNE.getLifetimeWrathCookies();

        if (lifetimeWrathCookies >= 66) {
            var achievementName = 'Warm-Up Ritual';
            if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                markAchievementWon(achievementName);
            }
        }

        if (lifetimeWrathCookies >= 666) {
            var achievementName = 'Deal of the Slightly Damned';
            if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                markAchievementWon(achievementName);
            }
        }

        if (lifetimeWrathCookies >= 6666) {
            var achievementName = 'Baker of the Beast';
            if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                markAchievementWon(achievementName);
            }
        }

        // Check golden cookie time achievement
        if (Game.startDate) {
            var currentTime = Date.now();
            var timeElapsed = currentTime - Game.startDate;
            var twoMinutesInMs = 120 * 1000;

            if (timeElapsed <= twoMinutesInMs && (Game.goldenClicksLocal || 0) > 0) {
                var achievementName = 'Second Life, First Click';
                if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                    markAchievementWon(achievementName);
                }
            }
        }

        // Check The Final Challenger achievement (10 out of 18 challenge achievements)
        var challengeAchievementsWon = countChallengeAchievements();

        if (challengeAchievementsWon >= 10) {
            var achievementName = 'The Final Challenger';
            if (Game.Achievements[achievementName] && !Game.Achievements[achievementName].won) {
                markAchievementWon(achievementName);

                // Check upgrades after earning The Final Challenger
                setTimeout(function() {
                    runUnlockPass();
                }, 100);
            }
        }
    }

    var BUILDING_DISCOUNT = 0.15;
    var BUILDING_EFFICIENCY = 0.25;
    var buildingUpgradeIndex = null;

    function getBuildingUpgradeIndex() {
        if (buildingUpgradeIndex) return buildingUpgradeIndex;
        buildingUpgradeIndex = { discount: {}, efficiency: {} };
        var list = (window.JNEData && window.JNEData.upgradeData && window.JNEData.upgradeData.building) || [];
        list.forEach(function(u) {
            if (!u.building || !u.name) return;
            var set = u.type === 'discount' ? buildingUpgradeIndex.discount : buildingUpgradeIndex.efficiency;
            (set[u.building] = set[u.building] || []).push({ name: u.name, building: u.building, tier: jneTierFor(u.threshold, 800) });
        });
        return buildingUpgradeIndex;
    }

    function isBoughtUpgrade(name) {
        var u = Game.Upgrades[name];
        return !!(u && u.bought);
    }

    function unshackleFactor(entry) {
        var b = Game.Objects[entry.building];
        var tier = Game.Tiers[entry.tier];
        if (Game.ascensionMode == 1 || !b || !tier || !b.unshackleUpgrade) return 1;
        if (!(Game.Has(b.unshackleUpgrade) && Game.Has(tier.unshackleUpgrade))) return 1;
        return 1 + (b.id === 1 ? 0.25 : (20 - b.id) * 0.05);
    }

    // Game.magicCpS wrapper for the whole mod
    function addMagicCpSModifier(fn) {
        var list = Game._jneMagicCpSModifiers = Game._jneMagicCpSModifiers || [];
        list.push(fn);
        if (Game._jneMagicCpSInstalled) return;
        Game._jneMagicCpSInstalled = true;
        var base = Game.magicCpS || function() { return 1; };
        Game.magicCpS = function(what) {
            var mult = base.call(this, what);
            for (var i = 0; i < list.length; i++) mult = list[i](what, mult);
            return mult;
        };
    }

    function setupBuildingUpgradeMultipliers() {
        if (Game._jneBuildingMultipliersSetup) return;
        if (!modSettings.enableBuildingUpgrades) return;
        if (!Game.Objects || Object.keys(Game.Objects).length === 0) return;
        Game._jneBuildingMultipliersSetup = true;

        var index = getBuildingUpgradeIndex();

        addMagicCpSModifier(function(what, mult) {
            (index.efficiency[what] || []).forEach(function(e) {
                if (isBoughtUpgrade(e.name)) mult *= 1 + BUILDING_EFFICIENCY * unshackleFactor(e);
            });
            return mult;
        });

        var previousModifyBuildingPrice = Game.modifyBuildingPrice;
        Game.modifyBuildingPrice = function(building, price) {
            if (previousModifyBuildingPrice) price = previousModifyBuildingPrice.call(this, building, price);
            (index.discount[building.name] || []).forEach(function(d) {
                if (isBoughtUpgrade(d.name)) price *= 1 - BUILDING_DISCOUNT * unshackleFactor(d);
            });
            return price;
        };

        Game.storeToRefresh = 1;
    }

    ensureEventSystem();

    function attemptLumpPatch() {
        if (!Game || !Game.loadLumps || !Game.harvestLumps || !Game.clickLump) return false;
        applyLumpDiscrepancyPatch();
        return true;
    }

    attemptLumpPatch();
    setTimeout(function() {
        if (!attemptLumpPatch()) setTimeout(attemptLumpPatch, 1000);
    }, 100);

    // Expose basic mod info for integrations
    if (!Game.JNE) Game.JNE = {};
    Game.JNE.modName = modName;
    Game.JNE.modVersion = modVersion;
    // Only update enableCookieAge if we're not overwriting a loaded save value
    if (typeof Game.JNE.enableCookieAge === 'undefined') {
        Game.JNE.enableCookieAge = !!modSettings.enableCookieAge;
    }
    // Only initialize enableCookieAgeFromSave if it doesn't already exist (don't overwrite if set by save loading)
    if (typeof Game.JNE.enableCookieAgeFromSave === 'undefined') {
        Game.JNE.enableCookieAgeFromSave = false;
    }
    Game.JNE.isLoadingFromSave = true; // Start true so ticker skips updates until first save is loaded
    Game.JNE.isLoadPending = function() { return pendingInitTimerId !== null; };
    Game.JNE.cookieAgeProgress = cookieAgeProgress;
    Game.JNE.shadowAchievementMode = shadowAchievementMode;
    Game.JNE.createAchievement = createAchievement;
    Game.JNE.markAchievementWon = markAchievementWon;
    Game.JNE.addMagicCpSModifier = addMagicCpSModifier;
    // every name this build can save, per kind: what tools/gen_save_ids.js and the save id tests check JNEData.saveIds against
    Game.JNE.saveIdSources = function() {
        var hu = Game.JNE.HeavenlyUpgrades;
        return {
            achievements: modAchievementNames.slice(),
            upgrades: getModUpgradeNames(),
            heavenly: hu && typeof hu.getSavedNames === 'function' ? hu.getSavedNames() : []
        };
    };

    Game.JNE.onClonesPuzzleSolved = function(r) {
        if (r.tier === 'V' && !r.mistakes && !r.hints && r.ms <= 180000 && !r.restored) {
            awardShadowDeepAchievement('Clone Clone Authentic Clone');
        }
    };
    Game.JNE.onDownlineRelease = function(boredomCount) {
        if (boredomCount >= 5) awardShadowDeepAchievement('Are we there yet?');
    };
    Game.JNE.accomplishmintSuppressed = accomplishmintSuppressed;
    Game.JNE.isAccomplishmintInEffect = accomplishmintInEffect;
    Game.JNE.isAccomplishmintSuppressed = function(name) {
        return !!(accomplishmintSuppressed[name] && Game.JNE.isAccomplishmintInEffect());
    };
    // suppression guard
    if (Game.LoadSave && !Game.LoadSave._jneLoadGuarded) {
        var _jnePrevLoadSave = Game.LoadSave;
        Game.LoadSave = function() {
            Game.JNE._saveLoadingNow = true;
            try { return _jnePrevLoadSave.apply(this, arguments); }
            finally { Game.JNE._saveLoadingNow = false; }
        };
        Game.LoadSave._jneLoadGuarded = true;
    }
    if (typeof Game.Win === 'function' && !Game.Win._jneSuppressionGuard) {
        var _jneSuppressionPrevWin = Game.Win;
        Game.Win = function(what) {
            var _awardName = typeof what === 'string' ? what : (what && what.name);
            if (_awardName && accomplishmintSuppressed[_awardName] &&
                (Game.JNE.isAccomplishmintInEffect() || Game.JNE.isLoadingFromSave || Game.JNE._saveLoadingNow)) return;
            return _jneSuppressionPrevWin.apply(this, arguments);
        };
        Game.Win._jneSuppressionGuard = true;
    }
    Game.JNE.puzzleBuildingRequirements = puzzleBuildingRequirements;
    Game.JNE.puzzleRequiredUpgrades = puzzleRequiredUpgrades;
    Game.JNE.puzzleMinCookies = puzzleMinCookies;

    Game.JNE.setCookieAgeProgress = function(progress) {
        if (typeof progress !== 'number' || progress < 0 || progress > 50) {
            console.error('[JNE] Cookie Age progress must be a number between 0 and 50');
            return false;
        }

        cookieAgeProgress = progress;
        modSettings.cookieAgeProgress = progress;
        Game.JNE.cookieAgeProgress = progress;

        if (Game.Write) {
            Game.Write();
        }

        return true;
    };

    } // end initializeMod
})();
