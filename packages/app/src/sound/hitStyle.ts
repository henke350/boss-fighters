/**
 * Which hit sound fits a card: a sword rings, a bow twangs, a fireball roars. The card's name
 * decides, by the everyday words in it ("blade", "bow", "fire"), so it also works for cards taught
 * at the table. A name with none of the words keeps the plain sound of its damage type.
 * Our own choice; the printed game has no sounds.
 */
import type { DamageType } from "@bfc/engine";
import type { SoundCue } from "./cues";

/** The plain sound of each damage type: used when the card's name says nothing more. */
export const PLAIN_HIT: Record<DamageType, SoundCue> = {
  melee: "hitMelee",
  ranged: "hitRanged",
  magic: "hitMagic",
};

/** Per damage type: the first row with a word found in the card's name wins. */
const STYLES: Record<DamageType, readonly (readonly [SoundCue, RegExp])[]> = {
  melee: [
    ["hitBlade", /sword|blade|sabre|saber|cleaver|axe|scythe|rapier|katana|glaive|halberd|slash/],
    ["hitDagger", /dagger|knife|knives|shiv|stiletto|needle|fang|tooth|sting/],
    ["hitBlunt", /club|hammer|mace|morning star|maul|staff|whack|smash|rock|stone|meteor|anvil/],
    ["hitBody", /knuckle|fist|punch|kick|ram|shoulder|spike|headbutt|tackle|bear|claw|bite/],
  ],
  ranged: [
    ["hitCrossbow", /crossbow|bolt|ballista/],
    ["hitStone", /sling|pebble|rock|stone|boulder|meteor|shard/],
    ["hitBow", /bow|arrow|volley|shot|quiver/],
    ["hitBlast", /blast|bomb|powder|cannon|musket|pistol|grenade|dent|explos/],
    ["hitBeast", /crow|raven|hornet|bee|wasp|swarm|bat|hawk|falcon|eagle|owl/],
    ["hitThrown", /throw|dart|dagger|knife|knives|axe|javelin|spear|shuriken|star|tooth|needle/],
  ],
  magic: [
    ["hitLightning", /lightning|thunder|storm|spark|shock|volt|static/],
    ["hitFire", /fire|flame|burn|blaze|sun|meteor|ember|lava|magma|inferno|scorch/],
    ["hitShadow", /shadow|dark|drain|curse|doom|void|death|necro|blood|hex/],
    ["hitSpirit", /spirit|ancestr|ghost|soul|holy|light|bless|gaia|nature|thorn|moon|star/],
    ["hitArcane", /./],
  ],
};

/** The hit sound for this card when it deals this type of damage. */
export function hitStyle(cardName: string | undefined, damageType: DamageType): SoundCue {
  if (!cardName) return PLAIN_HIT[damageType];
  const name = cardName.toLowerCase();
  return STYLES[damageType].find(([, words]) => words.test(name))?.[0] ?? PLAIN_HIT[damageType];
}
