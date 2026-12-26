import { describe, expect, it } from 'vitest';
import { FURNITURE_CATALOGUE, FURNITURE_CATEGORIES } from '../furnitureCatalogue';

describe('Bathroom & Washroom Furniture Catalogue', () => {
  it('registers Bathroom & Washroom category', () => {
    const cat = FURNITURE_CATEGORIES.find((c) => c.id === 'bathroom');
    expect(cat).toBeDefined();
    expect(cat?.label).toBe('Bathroom & Washroom');
  });

  it('includes all required fixtures, showers, tubs, vanities, and accessories', () => {
    const bathroomItems = FURNITURE_CATALOGUE.filter((i) => i.category === 'bathroom');
    const names = new Set(bathroomItems.map((i) => i.name.toLowerCase()));

    const requiredNames = [
      'western toilet',
      'wall-mounted toilet',
      'indian-style toilet',
      'wash basin',
      'pedestal sink',
      'countertop wash basin',
      'wall-mounted wash basin',
      'bathroom vanity unit',
      'bathroom cabinet',
      'bathroom mirror',
      'medicine cabinet',
      'urinal',
      'standard shower',
      'rain shower',
      'wall-mounted shower',
      'handheld shower',
      'shower panel',
      'shower enclosure',
      'glass shower cubicle',
      'walk-in shower',
      'shower tray',
      'bathtub',
      'jacuzzi-style bathtub',
      'towel rack',
      'towel holder',
      'toilet paper holder',
      'soap dispenser',
      'soap dish',
      'toothbrush holder',
      'bathroom shelf',
      'hooks and hangers',
      'bathroom bin',
      'bathroom stool',
      'laundry basket',
      'bathroom storage unit',
      'bathroom exhaust fan',
    ];

    for (const req of requiredNames) {
      expect(names.has(req)).toBe(true);
    }

    for (const item of bathroomItems) {
      expect(item.defaultSizeM.width).toBeGreaterThan(0);
      expect(item.defaultSizeM.depth).toBeGreaterThan(0);
      expect(item.defaultSizeM.height).toBeGreaterThan(0);
    }
  });
});
