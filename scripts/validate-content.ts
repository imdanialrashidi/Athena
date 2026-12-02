import { formatInventory, validateContentRepository } from '../src/engine/content/validate.ts';

const args = process.argv.slice(2);
const rootIndex = args.indexOf('--root');
const academyIndex = args.indexOf('--academy');
const root = rootIndex >= 0 ? (args[rootIndex + 1] ?? process.cwd()) : process.cwd();
const academy = academyIndex >= 0 ? args[academyIndex + 1] : undefined;
const inventoryOnly = args.includes('--inventory');
const json = args.includes('--json');

const result = await validateContentRepository(root, {
  academy,
  demo: !args.includes('--no-demo')
});

if (json) {
  console.log(
    JSON.stringify(
      {
        ok: result.ok,
        errors: result.errors,
        warnings: result.warnings,
        inventory: result.inventory
      },
      null,
      2
    )
  );
} else {
  for (const warning of result.warnings) {
    console.warn(`warning: ${warning.file}: ${warning.message}`);
  }
  if (result.errors.length > 0) {
    console.error(`\n${result.errors.length} محتوای نامعتبر پیدا شد:\n`);
    for (const error of result.errors) {
      console.error(`- ${error.file}: ${error.message}`);
    }
  }
  if (inventoryOnly || result.ok) {
    console.log('\nDemo inventory:\n');
    console.log(formatInventory(result.inventory));
  }
  if (!inventoryOnly) {
    if (result.ok) {
      const totals = result.inventory.reduce(
        (sum, row) => {
          sum.concepts += row.concepts;
          sum.cards += row.flashcards;
          sum.exercises += row.exercises;
          sum.holdout += row.holdout;
          return sum;
        },
        { concepts: 0, cards: 0, exercises: 0, holdout: 0 }
      );
      console.log(
        `\ncontent validation passed: ${result.inventory.length} academies, ${totals.concepts} concepts, ${totals.cards} cards, ${totals.exercises} exercises, ${totals.holdout} holdout items.`
      );
    } else {
      console.error(`\ncontent validation failed with ${result.errors.length} error(s).`);
    }
  }
}

process.exit(result.ok ? 0 : 1);
