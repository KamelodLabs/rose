import { cn } from '@/shared/lib/cn';
import { groupBlocks, readNote, type BlockGroup } from '../model/note-blocks';

/** A run of blocks of a note, set as it was written. */
function Blocks({ group }: { group: BlockGroup }) {
  const [first] = group.blocks;
  if (group.kind === 'bullet' || group.kind === 'number') {
    const List = group.kind === 'bullet' ? 'ul' : 'ol';
    return (
      <List>
        {group.blocks.map((block) => (
          <li key={block.id}>{block.text}</li>
        ))}
      </List>
    );
  }
  if (!first?.text) return <p aria-hidden="true" className="note-body__gap" />;
  if (group.kind === 'heading') return <p className="note-body__heading">{first.text}</p>;
  if (group.kind === 'quote') return <blockquote>{first.text}</blockquote>;
  return <p>{first.text}</p>;
}

/** A note as it was left (DEC-034): its blocks, one a line, set as they were written. */
export function NoteBody({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cn('note-body', className)}>
      {groupBlocks(readNote(text)).map((group) => (
        <Blocks key={group.blocks[0]?.id} group={group} />
      ))}
    </div>
  );
}
