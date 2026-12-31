// The Archives' Fleet codex: each fleet's strengths, every ship design, and a full page for each notable ship.
// Events and pages marked with a mission id stay hidden until that mission is finished.
import { ASSETS, META } from '../assets';
import { DEFS, SPECIES, SPECIES_ORDER } from '../game/data';
import type { Progress } from './galaxy';

interface Notable { id: string; name: string; line: string; after?: string; page?: Page }
interface Page { sub: string; pics: [string, string, 'wide'?][]; facts: [string, string, string?][]; about: string[]; events: [string, string, string?][] }
interface Design { key: string; name: string; type: string; text: string; ships?: Notable[]; after?: string; crew?: number }
const RESOLUTE: Page = {
  sub: 'Lancer-class cruiser · Hull number UC-114',
  pics: [['fl_res_keel', 'Starboard side, under way', 'wide'], ['fl_res_side', 'From the side'], ['fl_res_top', 'From above'], ['fl_res_olympus', 'Leaving Olympus Station, 2240']],
  facts: [['Built at', 'Olympus Station yards, Earth orbit'], ['Keel laid', '2237'], ['Launched', '2239'], ['First captain', 'Commander Ash Calder'], ['First Officer', 'Lt Cdr Tamsin Reyes'], ['Crew', '120, over five decks'], ['Main weapon', 'Stasis Lance'], ['Home port', 'Berth 1, Olympus Station']],
  about: ['The Resolute was ordered in the UESC\'s first years, when the new fleet needed ships that could guard a convoy one week and hold a line the next. Her split prow is the barrel of her Stasis Lance, which can freeze an enemy ship where it stands.',
    'She spent 2239 on trials with a yard crew. A year later she was given to the top cadet of the Academy, with a hundred and twenty crew and a name to live up to.'],
  events: [['2240', 'Leaves Olympus Station under Commander Calder. Near Ceres she saves the colony freighter Hearthlight from raiders and recovers the drifting Magpie.', '1.01'],
    ['2240', 'Goes into the ion storm at Kessler Deep and brings the surviving miners out.', '1.02'],
    ['2240', 'Guards the first Lumen convoy home to Earth.', '1.04'],
    ['2240', 'Escorts Ambassador Osei to Nyx Point for the first meeting with the Kharr.', '2.01'],
    ['2240', 'Stops the runaway prototype UESC Wildfire on the Accord Line.', '2.04'],
    ['2240', 'Leads the defence of Proteus. Every dome still stands.', '2.05'],
    ['2240', 'Beaten at Deepwatch by the Ancestor\'s Oath. Thane Korrath lets her go.', '3.05']],
};
const OATH: Page = {
  sub: 'Vorkhan-class dreadnought · Flagship of the Thane',
  pics: [['fl_oath_side', 'From the side'], ['fl_oath_top', 'From above'], ['fl_oath_deepwatch', 'The fall of Deepwatch, 2240']],
  facts: [['Forged at', 'Ossa, the bone-white moon of Khar\'Tuun'], ['Forged in', 'The first winter of Korrath\'s watch, forty-one winters ago'], ['Commander', 'Thane Korrath'], ['First officer', 'Arkh Vessa'], ['Crew', '320'], ['Main weapon', 'Spinal blast cannon'], ['Also carries', 'The War Cry']],
  about: ['The Kharr do not say that a ship is built. The Oath was forged on Ossa, the bone-white moon where every Dominion warship begins, and each plate of her shell carries a family name.',
    'She is painfully slow and very hard to kill. She has never once retreated.'],
  events: [['2240', 'Meets the UESC at Nyx Point. The first Kharr ship that humans ever spoke to.', '2.01'],
    ['2240', 'Guards the pilgrim ships at Nyx Point and tears out the UESC mining rigs.', '3.01'],
    ['2240', 'Takes a UESC Lumen convoy, and finds the sealed 2234 survey aboard.', '3.02'],
    ['2240', 'Holds the gate at the Vault of Nyx while the Keepers escape. The Heart is taken.', '3.04'],
    ['2240', 'Destroys Deepwatch Station and spares the UESC Resolute.', '3.05']],
};
const WILDFIRE: Page = {
  sub: 'Aurora-class prototype cruiser · The first ship with a Lumen core',
  pics: [['fl_wf_side', 'From the side'], ['fl_wf_top', 'From above'], ['fl_wf_jump', 'The first Lumen jump, Neptune, 2240']],
  facts: [['Completed', '2240'], ['First flight', 'From Neptune orbit'], ['Commander on trial', 'Ash Calder'], ['Crew', '100'], ['Drive', 'Lumen drive'], ['Weapons', 'Beam banks and torpedoes'], ['Status', 'Boarded and shut down. Weapons log sealed', '2.04']],
  about: ['The Wildfire was built round a single Lumen crystal. Her hull is split open to hold it, and drawn out ahead into one long needle.',
    'The Admiral promised that she would cross the solar system faster than any ship had ever travelled. Her crew say that the core sings.'],
  events: [['2240', 'Makes the first Lumen jump in history. The core pulls her off course to Erebus Hollow, beyond the charts, and she fights her way home.', '2.03'],
    ['2240', 'Opens fire on a Kharr warship at the Accord Line. The Resolute\'s crew board her and pull the core couplings.', '2.04'],
    ['2240', 'Her weapons log shows that nobody aboard gave the order to fire. The log is sealed by the Fleet Admiral.', '2.04']],
};
const SOVEREIGN: Page = {
  sub: 'Olympus-class carrier · Flagship of the Fleet Admiral',
  pics: [['fl_sov_top', 'From above'], ['fl_sov_side', 'From the side'], ['fl_sov_vault', 'At the Vault of Nyx, 2240']],
  facts: [['Built at', 'Olympus Station yards, Earth orbit'], ['Launched', '2234'], ['Flag officer', 'Fleet Admiral Corwen Hale'], ['Fighters', 'Six Wasps, on two decks'], ['Main weapon', 'A Stasis Lance, fitted for the flagship alone'], ['Home port', 'Olympus Station']],
  about: ['The Sovereign was the first carrier the new UESC built, and the first ship to give her class its shape: six hangar blocks round one long armoured deck. She was meant to show every colony that Earth had a fleet again, and that this time it would come when called.',
    'Admiral Hale has flown his flag in her since the day she was launched. Her crew say that he knows every name aboard. They also say that he never sleeps.'],
  events: [['2240', 'Leads the UESC fleet to the Vault of Nyx. When her cutters are lost or spent, her lance breaks the Kharr barrier, and the Heart is taken.', '3.04'],
    ['2240', 'Hale speaks to every world from her bridge, and says that the Heart has been taken into UESC protection.', '3.04']],
};
// v1.03: every named ship has a page
const VALIANT: Page = {
  sub: 'Lancer-class cruiser · Sister ship of the Resolute',
  pics: [['fl_vlt_proteus', 'At Proteus, 2240'], ['fl_vlt_convoy', 'With the first Lumen convoy, 2240'], ['fl_res_side', 'The Lancer hull, from the side']],
  facts: [['Built at', 'Olympus Station yards, Earth orbit'], ['Launched', '2238, a year before the Resolute'], ['Crew', '120, over five decks'], ['Main weapon', 'Stasis Lance'], ['Usual station', 'The outer worlds'], ['Known for', 'Holding the line at Proteus', '2.05']],
  about: ['The Valiant came off the slip a year before the Resolute, and the two crews have never let each other forget it. They were built from the same plans, in the same yard, by many of the same hands.',
    'She has none of her sister\'s fame. While the Resolute makes the news, the Valiant is the other cruiser: the one on the far side of the convoy, or at the quiet end of the line. Her crew are proud of that. A line has two ends, they say.'],
  events: [['2240', 'Flies beside the Resolute to bring the first Lumen convoy home to Earth.', '1.04'],
    ['2240', 'Stands with the Resolute between the Kharr and the domes of Proteus. Every one of them still stands.', '2.05'],
    ['2240', 'Leads the picket at Nyx Point. Kharr guns cripple her, and she jumps clear.', '3.01'],
    ['2240', 'Faces the Ancestor\'s Oath in the defence of Deepwatch Station.', '3.05']],
};
const SABRE: Page = {
  sub: 'Two Blade-class interceptors · The Resolute\'s wingmates',
  pics: [['fl_blade_pair', 'Either side of the Resolute, off Ceres'], ['fl_blade_side', 'From the side'], ['fl_blade_top', 'From above']],
  facts: [['Built at', 'Olympus Station yards, Earth orbit'], ['Launched', 'On the same morning, in 2239'], ['Crew', '40 each'], ['Work', 'Escort, and hunting fighters'], ['Fly with', 'UESC Resolute'], ['Known for', 'Never being seen apart']],
  about: ['The Sabre and the Arrow were laid down side by side and launched an hour apart. The Sabre was first. The Arrow\'s crew dispute this.',
    'On a long patrol the Sabre keeps to port of the Resolute and the Arrow to starboard. They are small, fast and lightly built, and they make up for it by always being in the right place. When Commander Calder says "Sabre, Arrow", both of them have usually moved already.'],
  events: [['2240', 'Join the Resolute on her first patrol, and guard the Hearthlight while she takes on the raiders.', '1.01'],
    ['2240', 'Escort the first Lumen convoy home to Earth.', '1.04'],
    ['2240', 'Fly with Ambassador Osei to Nyx Point for the first meeting with the Kharr.', '2.01'],
    ['2240', 'Hunt raiders between the domes of Proteus.', '2.05'],
    ['2240', 'Fight in the defence of Deepwatch Station.', '3.05']],
};
const LANTERN: Page = {
  sub: 'Veilcutter-class scout · The ship that found the signal',
  pics: [['fl_lan_jupiter', 'Among the moons of Jupiter, 2240'], ['fl_lan_side', 'From the side'], ['fl_lan_top', 'From above']],
  facts: [['Built at', 'Olympus Station yards, Earth orbit'], ['Crew', '40, most of them scientists'], ['Carries', 'Five sensor buoys'], ['Weapons', 'Light. She would rather not be there'], ['Laboratory', 'Under the green glass'], ['Known for', 'Tracing the Kessler Deep signal to Nyx Point']],
  about: ['The Lantern is built round a glass laboratory, with a sensor panel on either side that can hear a whisper across half the solar system. She is quiet, patient and easy to miss, and all three are on purpose.',
    'Her crew leave one lamp burning in the laboratory, day and night. It was lit on her first voyage, and nobody aboard will say what happens if it goes out.'],
  events: [['2240', 'Slips through the moons of Jupiter with Commander Calder at the helm, and traces the signal from Kessler Deep to Nyx Point.', '1.03'],
    ['2240', 'Surveys the great barrier at Nyx Point for the science teams at Deepwatch.', '2.02']],
};
const VOW: Page = {
  sub: 'Vashti reaver · The ship of Arkh Vessa',
  pics: [['fl_vow_top', 'From above'], ['fl_vow_side', 'From the side'], ['fl_vow_helios', 'The raid on the Port Helios lane, 2240']],
  facts: [['Forged at', 'Ossa, and fitted out at the Agica Shipyards'], ['Forged in', 'The year Vessa was named Arkh'], ['Commander', 'Arkh Vessa'], ['Sworn to', 'Thane Korrath'], ['Main weapons', 'Disruptors and torpedoes'], ['Known for', 'Blood Oath: the worse she is hurt, the harder she hits']],
  about: ['A Kharr captain names a ship once, and may not change it. Vessa chose the Ashen Vow after a promise that she has never explained to anyone but the Thane.',
    'She is the scout and the sharp edge of Korrath\'s fleet. When the Ancestor\'s Oath is the wall, the Vow is the hand that reaches over it.'],
  events: [['2240', 'Raids the Lumen haulers at Port Helios. Commodore Vantor beats her down to a wreck, and then lets her go.', '4.02'],
    ['2240', 'Carries Vessa to the peace summit at Helix Station.', '4.04'],
    ['2240', 'Shelters at Port Helios after the summit is betrayed, while Earth demands that Mars hand her over. Mars says no.', '4.05']],
};
const VALLES: Page = {
  sub: 'Tharsis-class railcruiser · Ochrai-Martian Union Navy',
  pics: [['fl_val_top', 'From above'], ['fl_val_side', 'From the side'], ['fl_val_phobos', 'Running the Phobos debris, 2240']],
  facts: [['Built at', 'Tharsis Dock, above Port Helios'], ['Began life as', 'An ore barge'], ['Commissioned', '2219'], ['Commander', 'Commodore Rhea Vantor'], ['Main weapon', 'Twin railguns, on a mine catapult\'s rails'], ['Named after', 'Valles Marineris, the Rift of the old Ochrai']],
  about: ['Free Mars had no shipyards in 2211, only miners and mining hulls. The Valles hauled Helite for UE-Space until her crew welded armour over the ore bays and ran a pair of Phobos launch rails down her spine.',
    'Half her crew are Ochrai and half are Mars-born. The Ochrai say that they can feel a round leave the rails through the soles of their feet.'],
  events: [['2240', 'Brings four food haulers out through the Phobos debris, past the UESC blockade, without firing a shot.', '4.01'],
    ['2240', 'Defends Port Helios from Kharr raiders, and spares the Ashen Vow.', '4.02'],
    ['2240', 'Seals the treaty zone round Helix Station.', '4.03'],
    ['2240', 'Pulls the delegates out of the Helix summit, when the crewless experimental ships open fire.', '4.04'],
    ['2240', 'Holds Port Helios against the UESC, and wins the time to get the truth out.', '4.05']],
};
const MARAUDER: Page = {
  sub: 'Stolen UE-Space stealth interceptor · Kade Renn\'s ship',
  pics: [['fl_mb_now', 'As she flies today, 2240'], ['fl_mb_2210', 'As stolen from UE-Space, 2210'], ['fl_mb_lark', 'With the Larkspur']],
  facts: [['Built by', 'UE-Space, as a one-off prototype'], ['Serial number', 'Burned off'], ['Stolen by', 'Her own test pilot'], ['Pilot', 'Kade Renn'], ['Engines', 'Three rotating cores. She was built with one'], ['Weapons', 'Side guns and torpedoes'], ['Painted on the nose', 'Still Flying']],
  about: ['Kade Renn flew her as a UE-Space test pilot, and then flew away in her. She was built to slip past sensors, and thirty years of patches have not quite spoiled that.',
    'Little of her plating is original. Ask Kade what she is called these days, and Kade will point at the words sprayed on her nose. Her name has not changed.'],
  events: [['2210', 'Carries Kade Renn and Lyra Voss out of the Ganymede Vault with the stolen AI Core.'],
    ['2210', 'Sends the Inferno Protocol from the Jovian Grave, and the swarm of Solace flies into the Sun.'],
    ['2230', 'Drops out of the sky over Charon to help Lyra and her son Talon.'],
    ['2240', 'Slips into a UESC convoy under a borrowed name, and leaves with a crate that was not hers.', '5.01']],
};
const MAGPIE: Page = {
  sub: 'Picker gunboat · Ceres Strays',
  pics: [['fl_mag_top', 'From above'], ['fl_mag_strays', 'The Ceres Strays']],
  facts: [['Began life as', 'An ore tug, working out of Ceres'], ['Flies with', 'The Ceres Strays'], ['Main weapon', 'A railgun on the old drill mount'], ['Still carries', 'Her last load of ore']],
  about: ['The Magpie is a mining tug, and still looks like one. The claw on her port side was made to hold rock still. The drill on the other side came off to make room for a gun.',
    'The Strays were miners before they were raiders. When they lost their homes on Ceres they took the only things they had left, which were the ships.'],
  events: [['2240', 'Found drifting near Ceres after the attack on the Hearthlight, and recovered by the UESC Resolute.', '1.01'],
    ['2240', 'Josie Dennick was flying her that day, for her father\'s crew. The news never said so.', '5.02']],
};
const LARKSPUR: Page = {
  sub: 'Scout cruiser · Lyra Voss\'s ship',
  pics: [['fl_lark_top', 'From above'], ['fl_lark_rocks', 'Among the asteroids'], ['fl_mb_lark', 'With the Marauder\'s Blade']],
  facts: [['Pilot', 'Lyra Voss'], ['Once known as', 'Veilcutter'], ['Flag', 'None'], ['Engines', 'One main drive and four turning thrusters'], ['Weapons', 'One light beam'], ['Known for', 'Turning inside anything that chases her']],
  about: ['Lyra Voss hunted the last of Solace for twenty years in a slim old scout cruiser called the Veilcutter. She is wanted for questioning now, so the ship has a new coat of paint and a flower\'s name.',
    'She is not a Black Fang ship. She flies beside them when it suits her, and she is the only one in the hangar that is ever clean.'],
  events: [['2230', 'As the Veilcutter, follows the trail of Solace to Thebe, Iapetus and Charon.'],
    ['2240', 'Joins the defence of Port Helios, and takes the courier the rest of the way.', '4.05'],
    ['2240', 'Runs the Grindstone with the last copy of the proof.', '5.05']],
};
export const FLEETS: { id: string; name: string; badge: string; col: string; note: string; ships: Design[] }[] = [
  { id: 'uesc', name: 'UESC', badge: 'badge_uesc', col: '#9db6ff', note: 'Armoured hulls, orange command stripes, and a ship for every job.', ships: [
    { key: 'c_cruiser', name: 'Lancer class', type: 'Cruiser', text: 'The line ship of the fleet. The long split prow is a Stasis Lance that can freeze a target for three seconds.',
      ships: [{ id: 'resolute', name: 'UESC Resolute', line: 'The pride of the fleet', page: RESOLUTE }, { id: 'valiant', name: 'UESC Valiant', line: 'Defender of Proteus', after: '2.05', page: VALIANT }] },
    { key: 'c_aurora', name: 'Aurora class', type: 'Prototype cruiser', after: '2.03', text: 'The first ship powered by Lumen. Her armour opens round a bare crystal core that glows violet, and pulses.',
      ships: [{ id: 'wildfire', name: 'UESC Wildfire', line: 'The future of the fleet', page: WILDFIRE }] },
    { key: 'c_trident', name: 'Trident class', type: 'Advanced cruiser', crew: 140, text: 'Three prongs, three engines and three beams, which she can fire all at once. Faster and tougher than a Lancer.' },
    { key: 'c_halberd', name: 'Halberd class', type: 'Heavy cruiser', crew: 160, text: 'The heaviest cruiser Earth can build. A Stasis Lance runs the length of her spear, between two armoured blades.' },
    { key: 'c_carrier', name: 'Olympus class', type: 'Carrier', text: 'A mothership with six Wasp fighters. Recharges and rearms the ships around her.', ships: [{ id: 'sovereign', name: 'UESC Sovereign', line: 'Admiral Hale\'s flagship', after: '3.04', page: SOVEREIGN }] },
    { key: 'c_escort', name: 'Blade class', type: 'Interceptor', text: 'Small, fast and cheap. Blades screen the bigger ships and hunt fighters.', ships: [{ id: 'sabre', name: 'UESC Sabre and Arrow', line: 'The Resolute\'s wingmates', page: SABRE }] },
    { key: 'c_science', name: 'Veilcutter class', type: 'Scout', text: 'A glass laboratory between two sensor panels. Drops buoys that watch charted space.', ships: [{ id: 'lantern', name: 'UESC Lantern', line: 'Found the signal from Nyx', after: '1.03', page: LANTERN }] },
    { key: 'c_minelayer', name: 'Warden class', type: 'Minelayer', text: 'Lays magnetic mines and laser buoys, then waits. Restocks at a starbase.' },
    { key: 'c_hospital', name: 'Mercy class', type: 'Hospital ship', text: 'Restores crews and patches hulls. Carries no weapons.' },
    { key: 'c_colony', name: 'Hearth class', type: 'Colony ship', text: 'Everything a hundred settlers need to start a new world, under six glass domes.' },
    { key: 'c_freighter', name: 'Hauler class', type: 'Freighter', text: 'Mines and carries Alloy and Helite. The fleet would stop without them.' },
    { key: 'c_starbase', name: 'Olympus Station', type: 'Starbase', text: 'Headquarters, shipyard and home port, in orbit of Earth.' },
    { key: 'c_fighter', name: 'Wasp', type: 'Fighter', text: 'A two-seat fighter, launched from Olympus-class carriers.' }] },
  { id: 'kharr', name: 'Kharr Dominion', badge: 'badge_kharr', col: '#e8c060', note: 'Living-looking shells of overlapping bronze plate. The Kharr forge their ships; they do not build them.', ships: [
    { key: 'k_dread', name: 'Vorkhan class', type: 'Dreadnought', text: 'The biggest warship anyone has met. Painfully slow, with a spinal cannon that wrecks everything near the impact.', ships: [{ id: 'oath', name: 'Ancestor\'s Oath', line: 'Flagship of the Thane', page: OATH }] },
    { key: 'k_carrier', name: 'Dreadwing', type: 'Carrier', text: 'A mothership that keeps her Talon fighters under the shell and rearms the ships beside her.' },
    { key: 'k_warbird', name: 'Vashti', type: 'Reaver', text: 'The Dominion\'s line ship. Blood Oath: the worse she is hurt, the harder she hits.', ships: [{ id: 'vow', name: 'Ashen Vow', line: 'Arkh Vessa\'s ship', after: '4.02', page: VOW }] },
    { key: 'k_zhakar', name: 'Zhakar', type: 'Stalker', crew: 120, text: 'A narrow, fast hunter. Her two blade arms reach the enemy before the rest of her does.' },
    { key: 'k_morvhan', name: 'Morvhan', type: 'Warhorn', crew: 170, text: 'A great shell with two horns curved round an open furnace. The Kharr send her in first.' },
    { key: 'k_raider', name: 'Ghor\'ak', type: 'Raider', text: 'Fast, and full of boarders. Strikes once the shields are down.' },
    { key: 'k_colony', name: 'Settler', type: 'Colony ship', text: 'Carries settlers to a free planet.' },
    { key: 'k_freighter', name: 'Hauler', type: 'Freighter', text: 'Mines and carries Alloy and Helite.' },
    { key: 'k_starbase', name: 'Kharr fortress', type: 'Starbase', text: 'Part shipyard, part throne room, and armoured like a warship.' },
    { key: 'k_fighter', name: 'Talon', type: 'Fighter', text: 'Launched by Dreadwings, always in numbers.' }] },
  { id: 'mars', name: 'Ochrai-Martian Union', badge: 'badge_mars', col: '#ff7a4a', note: 'Mining hulls turned into a navy. Heavy armour, railguns, and nothing wasted.', ships: [
    { key: 'm_cruiser', name: 'Tharsis class', type: 'Railcruiser', text: 'The line ship of the Union. Her crew can patch her hull in the middle of a fight.', ships: [{ id: 'valles', name: 'OMU Valles', line: 'Commodore Vantor\'s ship', after: '4.01', page: VALLES }] },
    { key: 'm_arsia', name: 'Arsia class', type: 'Twin railcruiser', crew: 110, text: 'Two railguns side by side on a stripped-down hull. Free Mars builds her quickly.' },
    { key: 'm_pavonis', name: 'Pavonis class', type: 'Heavy railcruiser', crew: 160, text: 'Slabs of asteroid plate bolted round one very long rail. Slow, and very hard to kill.' },
    { key: 'm_carrier', name: 'Hellas class', type: 'Carrier', text: 'An armoured mothership with Gnat fighters.' },
    { key: 'm_frigate', name: 'Ares', type: 'Siege frigate', text: 'One enormous railgun. Outranges everything, but slow to reload.' },
    { key: 'm_escort', name: 'Dart class', type: 'Gunboat', text: 'An armoured gunboat. Its slugs punch partly through shields.' },
    { key: 'm_hospital', name: 'Aid tender', type: 'Hospital ship', text: 'Restores crews and patches hulls.' },
    { key: 'm_colony', name: 'Homestead', type: 'Colony ship', text: 'Carries settlers to a free planet.' },
    { key: 'm_freighter', name: 'Ore-hauler', type: 'Freighter', text: 'Mines and carries Alloy and Helite.' },
    { key: 'm_starbase', name: 'Tharsis Dock', type: 'Starbase', text: 'A working ore dock that learned to build warships.' },
    { key: 'm_fighter', name: 'Gnat', type: 'Fighter', text: 'Launched by Hellas carriers.' }] },
  { id: 'fang', name: 'Black Fang', badge: 'badge_fang', col: '#ff6a5e', note: 'Not a fleet but a flag. Stolen ships, rebuilt wrecks and home-made raiders, and no two of them match.', ships: [
    { key: 'f_blade', name: 'Marauder\'s Blade', type: 'Stealth interceptor', text: 'One of a kind. A stolen UE-Space prototype under thirty years of patches, with three engines where she used to have one.', ships: [{ id: 'marauder', name: 'Marauder\'s Blade', line: 'Kade Renn\'s ship', page: MARAUDER }] },
    { key: 'f_picker', name: 'Picker', type: 'Gunboat', text: 'An ore tug with a railgun where the drill was. The Ceres Strays fly them because they are all the Strays had.', ships: [{ id: 'magpie', name: 'Magpie', line: 'The tug that came back', after: '1.01', page: MAGPIE }] },
    { key: 'f_snapjaw', name: 'Snapjaw', type: 'Raider', text: 'An open pair of jaws with a gun in the throat. The Red Teeth build them, and send them in packs.' },
    { key: 'f_turncoat', name: 'Turncoat', type: 'Interceptor', text: 'A stolen Blade-class interceptor in black paint. One side was shot off and replaced with a Mars engine.' },
    { key: 'f_moray', name: 'Moray', type: 'Runner', text: 'Long, low, lopsided and very fast. If the Greyhulls are smuggling something, it is in here.' },
    { key: 'f_limpet', name: 'Limpet', type: 'Boarding ship', text: 'Two grapple arms and a cutting ring. Once a target\'s shields are down, her crew go across.' },
    { key: 'f_honest', name: 'Honest Face', type: 'Decoy freighter', text: 'A tired old hauler with a mixed load. One of the containers is full of guns.' },
    { key: 'f_onetusk', name: 'One-Tusk', type: 'Cruiser', text: 'A Lancer that lost half her prow, and her Stasis Lance with it. A Mars railgun is strapped over the wound.' },
    { key: 'f_carrion', name: 'Carrion', type: 'Cruiser', text: 'A dead Kharr Vashti, flying again on her good side. The rest is ribs. She still hits harder when she is hurt.' },
    { key: 'f_corsair', name: 'Marauder corsair', type: 'Heavy warship', text: 'The only big warship the Black Fang ever built. Five guns, none of them matching, and all of them down one side.' },
    { key: 'f_queen', name: 'Patchwork Queen', type: 'Flagship and carrier', text: 'A Mars stern, the bow of a UESC carrier and the horns of a Kharr one, welded together. Launches Fleas and rearms the ships beside her.' },
    { key: 'f_starbase', name: 'Hollowtooth', type: 'Starbase', text: 'A mined-out rock with a mouthful of teeth and four stolen docks. Home, for anyone nobody else will have.' },
    { key: 'f_colony', name: 'Squatter ark', type: 'Colony ship', text: 'Settles a free planet before anyone can ask to see the paperwork.' },
    { key: 'f_freighter', name: 'Jackdaw', type: 'Scrapper', text: 'Mines Alloy and Helite, and picks up anything shiny on the way home.' },
    { key: 'f_flea', name: 'Flea', type: 'Fighter', text: 'A seat, a gun and one stolen engine.' },
    { key: 'l_larkspur', name: 'Larkspur', type: 'Scout cruiser · not Black Fang', after: '4.05', text: 'Lyra Voss\'s ship. Small, quiet, and quicker to turn than anything that has ever chased her.', ships: [{ id: 'larkspur', name: 'Larkspur', line: 'Flies beside them, not for them', page: LARKSPUR }] }] },
  { id: 'solace', name: 'The Solancy', badge: 'badge_solancy', col: '#c99cf2', note: 'Bone-white hulls overgrown with Lumen crystal. Many ships, and one mind behind them.', ships: [
    { key: 's_vessel', name: 'The Vessel', type: 'The body of Solace', after: '6.01', text: 'The body the Solancy have been growing for Solace. It calls three ships at once, mends the fleet around it and launches swarms of Motes.' },
    { key: 's_siren', name: 'Siren', type: 'Caller', after: '5.05', text: 'Turns one ship against its own fleet for fifteen seconds. There are three seconds of warning: get out of her reach, freeze her, or destroy her.' },
    { key: 's_triptych', name: 'Triptych', type: 'Shardship', after: '5.05', text: 'Breaks into three shards that cage one ship, slow it down and drain its shields. Her heart stays behind. Destroy it and the shards go dark.' },
    { key: 's_reliquary', name: 'Reliquary', type: 'Remaker', after: '5.05', text: 'Two great hands of bone. They close round a cruiser with no crew left, and she comes out as one of theirs.' },
    { key: 's_echo', name: 'Echo', type: 'Mirror ship', after: '5.05', text: 'Fires back whatever kind of weapon last hit her.' },
    { key: 's_rlancer', name: 'Remade Lancer', type: 'Remade ship', after: '5.05', text: 'A UESC cruiser after the Reliquary has finished with her. The Remade have no crew, so nobody can board them.' },
    { key: 's_rvashti', name: 'Remade Vashti', type: 'Remade ship', after: '5.05', text: 'A Kharr reaver, taken after her crew were gone. The Kharr honour them as dead.' },
    { key: 's_rtharsis', name: 'Remade Tharsis', type: 'Remade ship', after: '5.05', text: 'A railcruiser of the Union. The rivets are still hers. The rest is crystal.' },
    { key: 's_requiem', name: 'Requiem class', type: 'Dreadnought', after: '6.01', text: 'A flying cathedral, with buttressed wings and a Lumen heart in the nave.' },
    { key: 's_litany', name: 'Litany class', type: 'Cruiser', after: '3.03', text: 'A long spire of a ship, her keel lit with shard-light from end to end.' },
    { key: 's_psalm', name: 'Psalm class', type: 'Frigate', after: '2.03', text: 'Fast and slender, with a shard of Lumen held between twin prongs.' },
    { key: 's_hulk', name: 'Grapple hulk', type: 'Refitted prison ship', after: '2.03', text: 'An old prison hull with grappling arms. Cultists crew it.' },
    { key: 's_choir', name: 'Choir', type: 'Drone', after: '2.03', text: 'A crewless drone. They sing to each other on frequencies that nobody else uses.' },
    { key: 's_starbase', name: 'The Cradle', type: 'Starbase', after: '5.05', text: 'A great bone shell with a crystal garden in its mouth. The Solancy do not build ships here. They grow them.' },
    { key: 's_colony', name: 'Seed ship', type: 'Colony ship', after: '5.05', text: 'Settles a free planet. It opens, and the planet begins to hum.' },
    { key: 's_freighter', name: 'Gleaner', type: 'Harvester', after: '5.05', text: 'Sweeps up Alloy and Helite. It brings home more Helite than any other miner.' },
    { key: 's_mote', name: 'Mote', type: 'Fighter', after: '6.01', text: 'A splinter of Solace. The Vessel sends them out in swarms.' }] },
];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const ABBR: Record<string, string> = { uesc: 'UESC', mars: 'OMU' };
/** What a fleet is good at and its starbase special, shown above its ships. Fleets nobody can command yet show why. */
const fleetHead = (id: string, note: string, col: string, known = true) => {
  const sp = SPECIES[id as keyof typeof SPECIES];
  return `<div class="fsum" style="--pc:${col}"><img src="${ASSETS[sp.badge]}" alt=""><div><h2>${esc(sp.name)}${ABBR[id] ? ` (${ABBR[id]})` : ''}</h2>${known ? `<p class="tg">${esc(sp.tagline)}</p>` : ''}<p>${esc(note)}</p></div>
    <div class="fspec">${sp.playable && known ? `<b>Strengths</b><p>${sp.traits.map(esc).join('<br>')}</p>${sp.superName ? `<b>${esc(sp.superName)}</b><p>${esc(sp.superBlurb)}</p>` : ''}` : `<b>Locked</b><p>${esc(sp.lockNote)}.</p>`}</div></div>`;
};
export function fleetsHtml(p: Progress, fleet: number, ship: string | null): string {
  const open = (id?: string) => !id || (p.stars[id] ?? 0) > 0;
  const id = SPECIES_ORDER[fleet], F = FLEETS.find(f => f.id === id), sp = SPECIES[id];
  const tabs = `<div class="asubtabs">${SPECIES_ORDER.map((k, i) => `<button class="pill ${i === fleet ? 'on' : 'ghost'}" data-fleet="${i}">${esc(SPECIES[k].short)}</button>`).join('')}</div>`;
  if (!F) return `${tabs}${fleetHead(id, '', sp.colour)}<p class="anote">Their ships will be listed here once you can command them.</p>`;
  const n = ship ? F.ships.flatMap(d => d.ships ?? []).find(s => s.id === ship) : null;
  if (n?.page) {
    const g = n.page, hid = g.events.filter(e => !open(e[2])).length;
    return `<div class="fpage"><div class="fhead"><button class="pill" data-fship="">Back to the fleet</button><div><h2>${esc(n.name)}</h2><p>${esc(g.sub)}</p></div><img src="${ASSETS[F.badge]}" alt=""></div>
      <div class="fpics">${g.pics.map(([k, c, wide]) => `<figure class="${wide ?? ''}"><img src="${ASSETS[k]}" alt=""><figcaption>${esc(c)}</figcaption></figure>`).join('')}</div>
      <div class="fcols"><div class="ffacts"><h3 class="ah">Ship record</h3>${g.facts.filter(e => open(e[2])).map(([a, b]) => `<div><b>${esc(a)}</b><span>${esc(b)}</span></div>`).join('')}</div>
      <div class="fhist"><h3 class="ah">History</h3>${g.about.map(t => `<p>${esc(t)}</p>`).join('')}<h3 class="ah">Notable events</h3>
      <div class="atime">${g.events.filter(e => open(e[2])).map(([y, t]) => `<div><b>${y}</b><span>${esc(t)}</span></div>`).join('')}</div>${hid ? `<p class="anote">${hid} more to come. Her record grows as you play the campaign.</p>` : ''}</div></div></div>`;
  }
  const pic = (k: string) => { const m = META.ships[k] ?? { frame: META.static[k].size }, z = Math.max(1, Math.min(4, Math.floor(150 / m.frame * 2) / 2)); return `<span class="fpic"><i style="width:${m.frame}px;height:${m.frame}px;background-image:url(${ASSETS[k]});transform:translate(-50%,-50%) scale(${z})"></i></span>`; };
  return `${tabs}${fleetHead(id, F.note, F.col, id !== 'solace' || open('5.05'))}
    <div class="fgrid">${F.ships.map(d => !open(d.after) ? `<div class="fcard locked"><span class="fpic"><b>?</b></span><div><h3>Classified</h3><p class="tg">Locked</p><p>Keep playing the campaign to unlock this ship.</p></div></div>` : `<div class="fcard ${d.ships ? 'big' : ''}">${pic(d.key)}<div><h3>${esc(d.name)}</h3><p class="tg">${esc(d.type)} · ${DEFS[d.key]?.crewless ? 'no crew' : `crew ${DEFS[d.key]?.crew ?? d.crew}`}</p><p>${esc(d.text)}</p>
      ${d.ships ? `<div class="fnote">${d.ships.filter(s => open(s.after)).map(s => `<button class="pill" data-fship="${s.id}" ${s.page ? '' : 'disabled'}><b>${esc(s.name)}</b><small>${esc(s.line)}</small></button>`).join('')}</div>` : ''}</div></div>`).join('')}</div>`;
}
