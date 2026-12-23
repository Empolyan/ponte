import { useCourseLanguage } from './courseLanguage.ts';
import { TargetText } from './TargetText.tsx';

const TOKEN = /(\[\[.+?\]\]|\*\*.+?\*\*|\*.+?\*)/;

/** Texto de explicação do curso: `**negrito**`, `*itálico*` e `[[língua-alvo]]`. */
export function RichText({ text }: { text: string }) {
  const { source } = useCourseLanguage();
  return (
    <span lang={source}>
      {text.split(TOKEN).map((part, index) => {
        if (part.startsWith('[[')) return <TargetText key={index} text={part.slice(2, -2)} />;
        if (part.startsWith('**')) {
          return (
            <strong key={index} className="font-strong">
              {part.slice(2, -2)}
            </strong>
          );
        }
        // Commissioner não tem itálico: a ênfase faz-se com peso.
        if (part.startsWith('*') && part.length > 2) {
          return (
            <em key={index} className="font-strong not-italic">
              {part.slice(1, -1)}
            </em>
          );
        }
        return part;
      })}
    </span>
  );
}
