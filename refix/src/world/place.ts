import type * as THREE from 'three';
import type { Box } from '../engine/collision.ts';
import type { Fixture } from './items.ts';

export type PlaceId = 'shop' | 'street' | 'market' | 'home';
/** Somewhere you can stand. Only one is drawn at a time. */
export interface Place {
  id: PlaceId;
  group: THREE.Group;
  colliders: Box[];
  fixtures: Fixture[];
  outdoors?: boolean;
  light(minutes: number): void;
}
