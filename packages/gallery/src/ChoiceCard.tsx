import "./ChoiceCard.css";
import { useQuasselComponents, type PendingAction } from "@schlenkr/quassel";

/** The host supplies the choices while open and leaves the outcome to quassel. */
export function ChoiceCard({ action, text, onChoose }: { action: PendingAction; text: string; onChoose: (option: string) => void }) {
  const { Button } = useQuasselComponents();
  const options = (action.payload as { options?: string[] }).options ?? [];
  return (
    <div className="choice-card">
      <div>{text}</div>
      <div className="choice-options">
        {options.map((option) => (
          <Button key={option} onClick={() => onChoose(option)} size="sm" variant="outline">{option}</Button>
        ))}
      </div>
    </div>
  );
}
