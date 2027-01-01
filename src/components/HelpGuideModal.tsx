import { useState } from 'react';
import {
  X,
  Footprints,
  Crosshair,
  HeartPulse,
  Package,
  UserCheck,
  Users,
  Hand,
  Compass,
  Pause,
  Info,
} from 'lucide-react';

interface HelpGuideModalProps {
  open: boolean;
  onClose: () => void;
  /** True when opened from active gameplay (displays paused badge), false from main menu */
  isGameplayPaused: boolean;
}

type SectionId =
  | 'howtoplay'
  | 'movement'
  | 'combat'
  | 'survival'
  | 'inventory'
  | 'characters'
  | 'companions'
  | 'interaction'
  | 'missions';

const SECTIONS: { id: SectionId; label: string; icon: typeof Footprints }[] = [
  { id: 'howtoplay', label: 'How to Play', icon: Info },
  { id: 'movement', label: 'Movement Controls', icon: Footprints },
  { id: 'combat', label: 'Combat & Weapons', icon: Crosshair },
  { id: 'survival', label: 'Survival Guide', icon: HeartPulse },
  { id: 'inventory', label: 'Inventory & Equipment', icon: Package },
  { id: 'characters', label: 'Character Guide', icon: UserCheck },
  { id: 'companions', label: 'Companion Guide', icon: Users },
  { id: 'interaction', label: 'Interaction Guide', icon: Hand },
  { id: 'missions', label: 'Missions & Objectives', icon: Compass },
];

function KeyCap({ children }: { children: string }) {
  return <kbd className="dz-kbd">{children}</kbd>;
}

function ControlRow({ keys, title, desc }: { keys: string[]; title: string; desc: string }) {
  return (
    <div className="dz-help-row">
      <div className="dz-help-keys">
        {keys.map((k, idx) => (
          <span key={k + idx} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            {idx > 0 && <span style={{ fontSize: 9, color: '#6b7e94' }}>/</span>}
            <KeyCap>{k}</KeyCap>
          </span>
        ))}
      </div>
      <div>
        <div className="dz-help-row-title">{title}</div>
        <div className="dz-help-row-desc">{desc}</div>
      </div>
    </div>
  );
}

function StatusNote({ text }: { text: string }) {
  return (
    <div className="dz-help-note">
      <Info size={13} style={{ flexShrink: 0, marginTop: 1, color: '#8bb4de' }} />
      <span>{text}</span>
    </div>
  );
}

export function HelpGuideModal({ open, onClose, isGameplayPaused }: HelpGuideModalProps) {
  const [activeSec, setActiveSec] = useState<SectionId>('howtoplay');

  if (!open) return null;

  const jumpTo = (id: SectionId) => {
    setActiveSec(id);
    const el = document.getElementById(`help-sec-${id}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      id="help-guide-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Help & Controls Guide"
      className="dz-help-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dz-help-window">
        {/* Header */}
        <div className="dz-help-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h2 className="font-display" style={{ margin: 0, fontSize: 22, letterSpacing: '0.16em', color: '#f1f5f9' }}>
                HELP &amp; CONTROLS GUIDE
              </h2>
              {isGameplayPaused && (
                <span className="dz-help-paused-badge">
                  <Pause size={10} /> GAME PAUSED
                </span>
              )}
            </div>
            <div style={{ fontSize: 10, color: '#8398b0', marginTop: 3, letterSpacing: '0.14em' }}>
              {isGameplayPaused
                ? 'Simulation & companions are paused. Close this window to resume exactly where you left off.'
                : 'Reference guide for DEAD ZONE controls and systems. Closing returns to Character Selection.'}
            </div>
          </div>
          <button
            id="help-close-btn"
            onClick={onClose}
            className="dz-tool-btn"
            style={{
              height: 34,
              padding: '0 14px',
              borderColor: 'rgba(156, 192, 228, 0.55)',
              color: '#f1f5f9',
            }}
          >
            <X size={14} />
            <span>Close</span>
          </button>
        </div>

        {/* Body: category sidebar + single organized scrollable window */}
        <div className="dz-help-body">
          <nav className="dz-help-nav" aria-label="Help categories">
            {SECTIONS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => jumpTo(id)}
                className="dz-help-nav-btn"
                style={{
                  borderColor: activeSec === id ? 'rgba(148, 190, 232, 0.55)' : 'transparent',
                  background: activeSec === id ? 'rgba(28, 44, 64, 0.85)' : 'transparent',
                  color: activeSec === id ? '#f1f5f9' : '#96a9be',
                }}
              >
                <Icon size={13} />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="dz-help-content">
            {/* 0. HOW TO PLAY */}
            <section id="help-sec-howtoplay" className="dz-help-sec">
              <h3 className="font-display dz-help-sec-title">
                <Info size={15} /> How to Play
              </h3>
              <div className="dz-help-card">
                <strong>Getting Started at St. Jude Hospital</strong>
                <p>
                  Click <strong>Start Game</strong> on the landing screen to enter the abandoned hospital starting grounds. Walk forward to the glowing <em>St. Jude Field Locker</em> on the right and press <KeyCap>E</KeyCap> (or click the prompt) to open <strong>Choose Your Character</strong>. Select one of the six unique survivors, customize clothing/gear if desired, confirm, and begin exploring the three-storey hospital and surrounding town.
                </p>
              </div>
            </section>

            {/* 1. MOVEMENT CONTROLS */}
            <section id="help-sec-movement" className="dz-help-sec">
              <h3 className="font-display dz-help-sec-title">
                <Footprints size={15} /> Movement Controls
              </h3>
              <ControlRow
                keys={['↑', '↓', '←', '→']}
                title="Primary Move (Arrow Keys)"
                desc="Primary accessible movement: Up (forward), Down (backward), Left (strafe left), Right (strafe right). Supports smooth diagonal movement relative to the camera."
              />
              <ControlRow
                keys={['W', 'A', 'S', 'D']}
                title="Alternative Move (WASD)"
                desc="Classic FPS movement keys remain fully supported alongside Arrow Keys."
              />
              <ControlRow
                keys={['Shift']}
                title="Sprint / Run"
                desc="Hold while moving in a standing posture to run faster. Uses stamina and increases hunger, thirst, and fatigue. Disabled while crawling, sitting, low on stamina, or suffering a severe leg injury."
              />
              <ControlRow
                keys={['Space']}
                title="Jump"
                desc="Jump when grounded with sufficient overhead clearance. Cannot jump while airborne or sitting."
              />
              <ControlRow
                keys={['C', 'Ctrl']}
                title="Crouch"
                desc="Toggle crouched posture to lower camera and collision height, move quietly, and train Stealth. Standing up checks overhead clearance automatically."
              />
              <ControlRow
                keys={['Shift + C']}
                title="Crawl / Prone"
                desc="Toggle prone crawling close to the ground for low spaces. Slower than crouching and checks headroom before standing or rising."
              />
              <ControlRow
                keys={['X']}
                title="Sit / Stand"
                desc="Sit on a nearby chair or bench when prompted, or sit on the ground to speed up stamina recovery, reduce fatigue, and steady sanity."
              />
              <ControlRow
                keys={['Mouse']}
                title="Look Around"
                desc="Moves the first-person camera via pointer lock after deploying, or hold Left Mouse Button and drag if pointer lock is released."
              />
              <ControlRow
                keys={['F']}
                title="Restore Mouse Look / Resume"
                desc="Resumes from the Pause Menu or locks the free cursor back into first-person camera rotation while preserving your exact position and view direction."
              />
              <ControlRow
                keys={['L']}
                title="Toggle Flashlight / Headlights"
                desc="Switches your handheld flashlight (or SUV headlights while driving) on and off."
              />
              <ControlRow
                keys={['Esc']}
                title="Pause Menu / Free Cursor"
                desc="Releases pointer lock, shows the cursor, and opens the Pause Menu (freezing simulation, movement, shooting, and camera). Press F or click Resume to lock the cursor back."
              />
            </section>

            {/* 2. COMBAT & WEAPONS */}
            <section id="help-sec-combat" className="dz-help-sec">
              <h3 className="font-display dz-help-sec-title">
                <Crosshair size={15} /> Combat &amp; Weapons
              </h3>
              <ControlRow
                keys={['Enter', 'LMB', 'G']}
                title="Shoot / Fire Weapon"
                desc="Press Enter (primary), Left Mouse Button, or G to fire your equipped firearm (recoil, muzzle flash, ammo consumption, wear) or use the right-side SHOOT button for smart target lock."
              />
              <ControlRow
                keys={['Backspace', 'R']}
                title="Reload Firearm"
                desc="Press Backspace (primary) or R to reload your equipped firearm from spare inventory rounds."
              />
              <ControlRow
                keys={['RMB', 'V']}
                title="Aim Down Sights (ADS)"
                desc="Hold Right Mouse Button (or V) while holding the 9mm Service Pistol to raise iron sights to eye center with focused zoom."
              />
              <ControlRow
                keys={['Q']}
                title="Inspect Weapon"
                desc="Tilts your equipped weapon smoothly in first-person to inspect condition and surface details."
              />
              <ControlRow
                keys={['1', '2', '3', 'Wheel']}
                title="Quick Switch / Cycle Weapons"
                desc="Switch directly with 1–3 or roll the Mouse Wheel to cycle carried weapons and tools without opening a menu."
              />
              <ControlRow
                keys={['B']}
                title="Quick Melee / Shove"
                desc="Performs a close-range defensive melee shove (2.75m, knockback + stagger) even while holding a firearm."
              />
              <ControlRow
                keys={['H']}
                title="Quick Heal"
                desc="Uses the most urgent medical item in your inventory (Bandage if bleeding, First-Aid Kit, Antibiotics, or Painkillers)."
              />
              <ControlRow
                keys={['I']}
                title="Equip / Unequip in Inventory"
                desc="Open Inventory to manage all carried weapons, tools (9mm Service Pistol, Steel Crowbar, Garage Wrench, Hunting Knife), and ammo."
              />
              <StatusNote text="12 infected zombie types + 2 rare specials (Quarantine Hazmat, Blighted Stalker) + 2 bosses (The Chief Surgeon in 2F Operating Theatre 1, Sergeant Hollow in the Ambulance Bay) patrol the world dynamically. Headshots deal 2.4x damage; leg shots cripple and slow them. No permanent zombie HUD markers — watch shadows and listen for 3D groans, snarls, and Screamer shrieks." />
            </section>

            {/* 3. SURVIVAL GUIDE */}
            <section id="help-sec-survival" className="dz-help-sec">
              <h3 className="font-display dz-help-sec-title">
                <HeartPulse size={15} /> Survival Guide
              </h3>
              <ControlRow
                keys={['U']}
                title="Health, Survival & Skills Panel"
                desc="Inspect overall Health, individual body-part condition, active status conditions, all 8 survival meters, and your 5 character skills."
              />
              <div className="dz-help-grid">
                <div className="dz-help-card">
                  <strong>Hunger &amp; Thirst</strong>
                  <p>Deplete gradually over time and faster while sprinting. Below 25%, stamina regenerates significantly slower. Restore using rations, energy bars, and water bottles.</p>
                </div>
                <div className="dz-help-card">
                  <strong>Stamina &amp; Fatigue</strong>
                  <p>Sprinting drains stamina and builds fatigue. Standing still or sitting accelerates recovery; high fatigue (&gt;80%) slows movement speed.</p>
                </div>
                <div className="dz-help-card">
                  <strong>Sleep &amp; Body Temperature</strong>
                  <p>Sleep slowly declines while active (pauses when sitting). Body temperature adjusts gently toward 36.6 °C indoors and 36.1 °C in the cold night exterior.</p>
                </div>
                <div className="dz-help-card">
                  <strong>Infection &amp; Sanity</strong>
                  <p>Bleeding raises infection over time; infection above 35% slowly drains health. Treat with Antibiotics. Exploring dark interiors without the flashlight slowly reduces sanity; sitting helps restore it.</p>
                </div>
                <div className="dz-help-card" style={{ gridColumn: '1 / -1' }}>
                  <strong>Health &amp; Body-Part Injuries</strong>
                  <p>Tracks Head, Torso, Left/Right Arm, and Left/Right Leg condition alongside Bleeding, Fracture, and Pain. Severe leg injuries or fractures slow movement and block sprinting; arm injuries add hand tremor. Treat with Bandages, First Aid Kits, or Painkillers (stronger with higher Medical skill).</p>
                </div>
              </div>
            </section>

            {/* 4. INVENTORY & EQUIPMENT */}
            <section id="help-sec-inventory" className="dz-help-sec">
              <h3 className="font-display dz-help-sec-title">
                <Package size={15} /> Inventory &amp; Equipment
              </h3>
              <ControlRow
                keys={['I']}
                title="Open / Close Inventory"
                desc="Displays every carried item, quantity, total weight, and maximum carry capacity (determined by equipped Backpack + Strength skill)."
              />
              <ControlRow
                keys={['E']}
                title="Collect Nearby Supplies"
                desc="When standing close to loot crates, medical supplies, documents, keys, or vehicle items in the world, press E to collect them directly into your active character's inventory."
              />
              <div className="dz-help-grid">
                <div className="dz-help-card">
                  <strong>Use Medical &amp; Consumables</strong>
                  <p>Click <em>Use</em> on Bandages, First Aid Kits, Painkillers, Antibiotics, Water, or Food inside Inventory to apply effects immediately.</p>
                </div>
                <div className="dz-help-card">
                  <strong>Manage Backpacks &amp; Gear</strong>
                  <p>Equip Satchel, Field Pack, or Tactical Rucksack to expand carry weight limit and update the 3D backpack model.</p>
                </div>
                <div className="dz-help-card">
                  <strong>Transfer &amp; Drop</strong>
                  <p>Click <em>Give to [Companion]</em> to share an item (checks receiver capacity) or <em>Drop</em> to discard an item from inventory.</p>
                </div>
                <div className="dz-help-card">
                  <strong>Equipment Slots</strong>
                  <p>Click <em>Equip / Unequip</em> on any weapon, tool, or backpack. Active held items render directly in your first-person hands.</p>
                </div>
              </div>
            </section>

            {/* 5. CHARACTER GUIDE */}
            <section id="help-sec-characters" className="dz-help-sec">
              <h3 className="font-display dz-help-sec-title">
                <UserCheck size={15} /> Character Guide
              </h3>
              <ControlRow
                keys={['P']}
                title="Switch Active Character"
                desc="Open Party, Switching & Roles and click Switch on any recruited survivor. Each character retains their own world position, health, injuries, survival needs, inventory, equipped gear, and skills."
              />
              <div className="dz-help-grid">
                <div className="dz-help-card">
                  <strong>Selection &amp; Customization</strong>
                  <p>At the hospital field locker, choose from all 6 unique survivors (<strong>Gladson Blackthorn</strong>, <strong>Emmanuel Voss</strong>, <strong>Jagan Cross</strong>, <strong>Ashley Graves</strong>, <strong>Archana Sterling</strong>, <strong>Karthik Stone</strong>). Customize Jacket, Shirt, Trousers, Boots, Gloves, Backpack, and Accessory (face, build, and hair stay locked).</p>
                </div>
                <div className="dz-help-card">
                  <strong>5 Balanced Skills</strong>
                  <p><strong>Strength</strong> raises carry capacity. <strong>Stamina</strong> reduces sprint drain (grows while running). <strong>Shooting</strong> grows on reload. <strong>Medical</strong> boosts healing (grows when treating injuries). <strong>Stealth</strong> grows while crouching/crawling.</p>
                </div>
              </div>
            </section>

            {/* 6. COMPANION GUIDE */}
            <section id="help-sec-companions" className="dz-help-sec">
              <h3 className="font-display dz-help-sec-title">
                <Users size={15} /> Companion Guide
              </h3>
              <ControlRow
                keys={['T']}
                title="Talk / Recruit Survivor"
                desc="Move near any companion or unrecruited town survivor (such as Priya or Eli) until the prompt appears, then press T to open Dialogue and make story choices."
              />
              <ControlRow
                keys={['P']}
                title="Group Commands & Roles"
                desc="Issue group orders (Follow, Stay, Hide, Defend, Search, Heal, Regroup, Stop), set individual Follow/Stay behavior, and assign roles (Guard, Medic, Scavenger, Fighter, Collector)."
              />
              <div className="dz-help-grid">
                <div className="dz-help-card">
                  <strong>Group Inventory Sharing</strong>
                  <p>Transfer supplies to recruited companions using <em>Give to [Name]</em> inside Inventory (I). Each companion tracks their own carry limit.</p>
                </div>
                <div className="dz-help-card">
                  <strong>Relationships &amp; Trust</strong>
                  <p>Dialogue choices dynamically shift Trust, Loyalty, Fear, Stress, and Opinion — and can recruit discovered survivors to follow your party.</p>
                </div>
              </div>
            </section>

            {/* 7. INTERACTION GUIDE */}
            <section id="help-sec-interaction" className="dz-help-sec">
              <h3 className="font-display dz-help-sec-title">
                <Hand size={15} /> Interaction Guide
              </h3>
              <ControlRow
                keys={['F']}
                title="Flashlight Toggle"
                desc="Turn your handheld flashlight ON or OFF (also available as a button in the top-right HUD). Essential for dark corridors and keeping sanity steady."
              />
              <ControlRow
                keys={['E']}
                title="Collect Environmental Objects"
                desc="Picks up nearby supply crates, medical props, documents, fuel cans, keys, and vehicle loot when the collect prompt appears."
              />
              <ControlRow
                keys={['T']}
                title="Speak With Survivors"
                desc="Opens dialogue with nearby companions or town survivors."
              />
              <ControlRow
                keys={['X']}
                title="Use Chairs & Benches"
                desc="Sit on nearby furniture or rest on the ground to recover."
              />
              <ControlRow
                keys={['K']}
                title="Save & Checkpoints"
                desc="Open Save & Checkpoints to manually Save Progress, Set Checkpoint Here & Save, Load Last Save, or Reset Save Data. Progress also autosaves every 90 seconds."
              />
              <ControlRow
                keys={['J', 'M']}
                title="Survival Hub & World Map"
                desc="Open Missions, Interactive Map with custom waypoints, Crafting & Weapon Repair, Courtyard Base Upgrades, Faction Trading, Difficulty/Weather/Accessibility Settings, 3 Save Slots, and Achievements."
              />
              <ControlRow
                keys={['Z']}
                title="Toss Stealth Decoy"
                desc="Throw a distracting scrap metal decoy to lure nearby zombies away while sneaking through dark corridors."
              />
              <StatusNote text="Top-right utility buttons: Return to Start smoothly returns you to the original hospital gate after confirmation. Locations opens an informational Walk-Only World Directory (no teleportation). Doorways and staircases are physically walked; key/access-card door unlocking and searchable container UIs are prepared for future updates." />
            </section>

            {/* 8. MISSIONS & OBJECTIVES */}
            <section id="help-sec-missions" className="dz-help-sec">
              <h3 className="font-display dz-help-sec-title">
                <Compass size={15} /> Missions &amp; Objectives
              </h3>
              <StatusNote text="Missions, Map, Crafting, Base Defense, Faction Trading, Multi-Slot Saves, Difficulty, Weather & Achievements are live inside Survival Operations (J) and World Map (M). Complete objectives to unlock multiple endings and New Game+." />
              <div className="dz-help-card">
                <strong>Current Exploration &amp; Story Context</strong>
                <p>
                  Explore St. Jude Government Hospital (Ground, First, and Second Floors), the central courtyard, parking area, Grocery Shops, Police Station Precinct 4, and FuelCo Petrol Station. Read each survivor&apos;s <em>Hospital Connection</em> and <em>Hidden Secret</em> in Character Selection, and speak with companions (<KeyCap>T</KeyCap>) to uncover memories and record story flags.
                </p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
