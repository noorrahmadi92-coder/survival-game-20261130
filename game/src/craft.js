// Inventory and crafting: every recipe, its cost, and what the player can afford.
// Nothing here touches the canvas; the game calls these and reports the result.
import { RECIPES, EAT } from './config.js';

export const ITEM_LABEL = {
  wood: 'Wood', stone: 'Stone', berry: 'Berries', fiber: 'Fiber',
  meat: 'Raw Meat', meal: 'Cooked Meal', cookedMeat: 'Cooked Meat',
};
export const ITEM_ICON = {
  wood: '🪵', stone: '🪨', berry: '🫐', fiber: '🌾',
  meat: '🍖', meal: '🍲', cookedMeat: '🍗',
};

export function canAfford(inv, cost) {
  for (const [item, n] of Object.entries(cost)) {
    if ((inv[item] || 0) < n) return false;
  }
  return true;
}

export function pay(inv, cost) {
  for (const [item, n] of Object.entries(cost)) inv[item] -= n;
}

export function craftableList(inv, nearFire) {
  return Object.entries(RECIPES).map(([id, r]) => {
    const needsFire = id === 'meal' || id === 'cookedMeat';
    return {
      id, ...r,
      afford: canAfford(inv, r.cost) && (!needsFire || nearFire),
      blockedByFire: needsFire && !nearFire,
    };
  });
}

// Craft `id` for `player` on `island`. Returns a message for the toast line, or null.
export function craft(id, player, island) {
  const recipe = RECIPES[id];
  if (!recipe) return null;
  const nearFire = island.nearFire(player.x, player.y, 170) !== null;
  if ((id === 'meal' || id === 'cookedMeat') && !nearFire) return 'Need a lit campfire nearby to cook.';
  if (!canAfford(player.inv, recipe.cost)) return `Need ${costText(recipe.cost)}.`;
  pay(player.inv, recipe.cost);
  if (id === 'campfire') {
    island.structures.push({ kind: 'campfire', x: player.x + 52, y: player.y + 30, lit: true, fuel: 999 });
    player.campfires += 1;
  } else if (id === 'shelter') {
    island.structures.push({ kind: 'shelter', x: player.x + 60, y: player.y + 34, lit: false, fuel: 0 });
    player.shelters += 1;
  } else if (id === 'torch') {
    player.hasTorch = true;
  } else if (id === 'spear') {
    player.hasSpear = true;
  } else if (id === 'meal') {
    player.inv.meal += 1;
  } else if (id === 'cookedMeat') {
    player.inv.cookedMeat += 1;
  }
  return `${recipe.name} crafted.`;
}

export function costText(cost) {
  return Object.entries(cost).map(([item, n]) => `${n} ${ITEM_LABEL[item]}`).join(' + ');
}

export function eat(player, kind) {
  if (kind === 'berry') {
    if (player.inv.berry < 1) return 'No berries to eat.';
    player.inv.berry -= 1;
    player.hunger = Math.min(100, player.hunger + EAT.berry);
    return 'Ate berries. +26 hunger.';
  }
  if (kind === 'meal') {
    if (player.inv.meal < 1) return 'No cooked meal.';
    player.inv.meal -= 1;
    player.hunger = Math.min(100, player.hunger + EAT.meal);
    return 'Ate a cooked meal. +55 hunger.';
  }
  if (kind === 'cookedMeat') {
    if (player.inv.cookedMeat < 1) return 'No cooked meat.';
    player.inv.cookedMeat -= 1;
    player.hunger = Math.min(100, player.hunger + EAT.cookedMeat);
    return 'Ate cooked meat. +70 hunger.';
  }
  return null;
}
