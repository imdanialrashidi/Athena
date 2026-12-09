import { describe, expect, it } from 'vitest';
import { isPublished, selectPublished } from '../../src/engine/content/publish';

const features = {
  evidence: true,
  playbook: true,
  comparisons: true,
  scenarios: true,
  challenges: true,
  dossiers: true
};

function entry(status: string) {
  return { status };
}

function loaded(status: string) {
  return { data: { status }, file: `${status}.md` };
}

function exercise(id: string, status: string, holdout = false) {
  return { id, status, holdout };
}

describe('selectPublished', () => {
  it('keeps only published rows and partitions holdout exercises', () => {
    const selected = selectPublished(
      {
        categories: [entry('published'), entry('draft')],
        concepts: [loaded('published'), loaded('reviewed')],
        exercises: [
          exercise('e1', 'published'),
          exercise('e2', 'published', true),
          exercise('e3', 'draft'),
          exercise('e4', 'published', true)
        ],
        scenarios: [entry('published')]
      },
      { features }
    );

    expect(selected.categories).toHaveLength(1);
    expect(selected.concepts).toHaveLength(1);
    expect(selected.concepts[0]?.file).toBe('published.md');
    expect(selected.exercises.map((item) => item.id)).toEqual(['e1']);
    expect(selected.holdout.map((item) => item.id)).toEqual(['e2', 'e4']);
    expect(selected.counts).toMatchObject({
      categories: 1,
      concepts: 1,
      exercises: 1,
      holdout: 2,
      scenarios: 1
    });
    expect(selected.gated).toEqual([]);
  });

  it('reports a published row in a disabled feature and drops the collection', () => {
    const selected = selectPublished(
      {
        scenarios: [entry('published'), entry('published')],
        comparisons: [entry('draft')],
        evidence: [loaded('published')]
      },
      { features: { ...features, scenarios: false, evidence: false } }
    );

    expect(selected.scenarios).toEqual([]);
    expect(selected.gated.sort()).toEqual(['evidence', 'scenarios']);
    expect(selected.counts.scenarios).toBe(0);
  });

  it('treats draft-only disabled collections as valid authoring material', () => {
    const selected = selectPublished(
      {
        comparisons: [entry('draft')],
        playbooks: [loaded('reviewed')]
      },
      { features: { ...features, comparisons: false, playbook: false } }
    );
    expect(selected.gated).toEqual([]);
    expect(selected.comparisons).toEqual([]);
    expect(selected.playbooks).toEqual([]);
  });

  it('exposes a single published predicate for both record shapes', () => {
    expect(isPublished(entry('published'))).toBe(true);
    expect(isPublished(loaded('published'))).toBe(true);
    expect(isPublished(entry('draft'))).toBe(false);
    expect(isPublished(loaded('reviewed'))).toBe(false);
  });
});

describe('feature-gated demo minima', () => {
  it('does not demand records for features that are intentionally disabled', async () => {
    const { requiredDemoMinimums } = await import('../../src/engine/content/validate');
    const enabled = requiredDemoMinimums({
      evidence: true,
      playbook: true,
      comparisons: true,
      scenarios: true,
      challenges: true,
      dossiers: true,
      journal: false,
      holdout: true
    });
    const keys = enabled.map(([key]) => key);
    expect(keys).toContain('evidence');
    expect(keys).toContain('scenarios');
    expect(keys).toContain('holdout');
    const disabled = requiredDemoMinimums({
      evidence: false,
      playbook: false,
      comparisons: false,
      scenarios: false,
      challenges: false,
      dossiers: false,
      journal: true,
      holdout: false
    });
    const disabledKeys = disabled.map(([key]) => key);
    expect(disabledKeys).not.toContain('evidence');
    expect(disabledKeys).not.toContain('scenarios');
    expect(disabledKeys).not.toContain('holdout');
    // Universal collections remain required.
    expect(disabledKeys).toEqual(
      expect.arrayContaining(['categories', 'concepts', 'flashcards', 'exercises', 'paths'])
    );
  });
});
