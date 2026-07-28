/**
 * Menu data access — pages and agents call this, not raw Firestore everywhere.
 *
 * Storage modes:
 * - Firestore when VITE_FIREBASE_* is set
 * - localStorage fallback so you can practice CRUD before Firebase is ready
 */

import {
  collection,
  doc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase.js';

const COLLECTION = 'menu';
const LOCAL_KEY = 'rao_menu_dishes';

/** Fixed ids so seeding is idempotent (React Strict Mode can mount twice in dev). */
const seedDishes = [
  {
    id: 'seed-masala-dosa',
    name: 'Masala Dosa',
    price: 80,
    category: 'Breakfast',
    vegetarian: true,
    available: true,
    description: 'Crispy rice crepe with potato masala',
  },
  {
    id: 'seed-chicken-biryani',
    name: 'Chicken Biryani',
    price: 220,
    category: 'Main',
    vegetarian: false,
    available: true,
    description: 'Fragrant basmati rice with spiced chicken',
  },
  {
    id: 'seed-paneer-butter-masala',
    name: 'Paneer Butter Masala',
    price: 180,
    category: 'Main',
    vegetarian: true,
    available: true,
    description: 'Cottage cheese in tomato-butter gravy',
  },
  {
    id: 'seed-filter-coffee',
    name: 'Filter Coffee',
    price: 40,
    category: 'Drinks',
    vegetarian: true,
    available: true,
    description: 'South Indian style decoction coffee',
  },
];

/** Prevents two parallel seeds both seeing an empty collection. */
let seedInFlight = null;

function readLocal() {
  const raw = localStorage.getItem(LOCAL_KEY);
  if (!raw) {
    const seeded = seedDishes.map((d, i) => ({
      id: `local-${i + 1}`,
      ...d,
      createdAt: new Date().toISOString(),
    }));
    localStorage.setItem(LOCAL_KEY, JSON.stringify(seeded));
    return seeded;
  }
  return JSON.parse(raw);
}

function writeLocal(dishes) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(dishes));
}

function normalizeDish(id, data) {
  return {
    id,
    name: data.name ?? '',
    price: Number(data.price) || 0,
    category: data.category ?? 'Main',
    vegetarian: Boolean(data.vegetarian),
    available: data.available !== false,
    description: data.description ?? '',
    createdAt: data.createdAt ?? null,
  };
}

export function getMenuStorageMode() {
  return isFirebaseConfigured ? 'firestore' : 'local';
}

export async function listDishes() {
  if (!isFirebaseConfigured) {
    return readLocal().sort((a, b) => a.name.localeCompare(b.name));
  }

  const snap = await getDocs(collection(db, COLLECTION));
  return snap.docs
    .map((d) => normalizeDish(d.id, d.data()))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function addDish(input) {
  const payload = {
    name: input.name.trim(),
    price: Number(input.price) || 0,
    category: input.category?.trim() || 'Main',
    vegetarian: Boolean(input.vegetarian),
    available: input.available !== false,
    description: input.description?.trim() || '',
  };

  if (!payload.name) {
    throw new Error('Dish name is required');
  }

  if (!isFirebaseConfigured) {
    const dishes = readLocal();
    const dish = {
      id: `local-${Date.now()}`,
      ...payload,
      createdAt: new Date().toISOString(),
    };
    dishes.push(dish);
    writeLocal(dishes);
    return dish;
  }

  const ref = await addDoc(collection(db, COLLECTION), {
    ...payload,
    createdAt: serverTimestamp(),
  });
  return normalizeDish(ref.id, payload);
}

export async function updateDish(id, input) {
  const payload = {
    name: input.name.trim(),
    price: Number(input.price) || 0,
    category: input.category?.trim() || 'Main',
    vegetarian: Boolean(input.vegetarian),
    available: input.available !== false,
    description: input.description?.trim() || '',
  };

  if (!payload.name) {
    throw new Error('Dish name is required');
  }

  if (!isFirebaseConfigured) {
    const dishes = readLocal();
    const idx = dishes.findIndex((d) => d.id === id);
    if (idx < 0) throw new Error('Dish not found');
    dishes[idx] = { ...dishes[idx], ...payload };
    writeLocal(dishes);
    return dishes[idx];
  }

  await updateDoc(doc(db, COLLECTION, id), payload);
  return normalizeDish(id, payload);
}

export async function removeDish(id) {
  if (!isFirebaseConfigured) {
    writeLocal(readLocal().filter((d) => d.id !== id));
    return;
  }
  await deleteDoc(doc(db, COLLECTION, id));
}

/**
 * Seed starter dishes once.
 * Uses fixed document ids + a lock so React Strict Mode / double refresh
 * cannot create duplicate seed rows.
 */
export async function seedMenuIfEmpty() {
  if (!isFirebaseConfigured) {
    return { seeded: false, reason: 'local mode already auto-seeds' };
  }

  if (seedInFlight) return seedInFlight;

  seedInFlight = (async () => {
    const existing = await listDishes();
    if (existing.length > 0) {
      return { seeded: false, reason: 'menu already has dishes' };
    }

    for (const dish of seedDishes) {
      const { id, ...fields } = dish;
      await setDoc(doc(db, COLLECTION, id), {
        ...fields,
        createdAt: serverTimestamp(),
      });
    }
    return { seeded: true, count: seedDishes.length };
  })();

  try {
    return await seedInFlight;
  } finally {
    seedInFlight = null;
  }
}

/** Keep one doc per dish name (case-insensitive); delete the rest. */
export async function dedupeMenuByName() {
  const dishes = await listDishes();
  const seen = new Map();
  const toDelete = [];

  for (const dish of dishes) {
    const key = dish.name.trim().toLowerCase();
    if (seen.has(key)) toDelete.push(dish.id);
    else seen.set(key, dish.id);
  }

  for (const id of toDelete) {
    await removeDish(id);
  }

  return { removed: toDelete.length };
}
