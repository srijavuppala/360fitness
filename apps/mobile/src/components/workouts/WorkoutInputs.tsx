import {
  createContext,
  type PropsWithChildren,
  useContext,
  useRef,
  useState,
} from "react";

type Registry = {
  register(id: string, commit: () => Promise<boolean>): () => void;
  flush(): Promise<boolean>;
};
const Context = createContext<Registry | null>(null);
/** Finish/save must validate every field, including a still-open keyboard. */
export function WorkoutInputs({ children }: PropsWithChildren) {
  const inputs = useRef(new Map<string, () => Promise<boolean>>());
  const [registry] = useState<Registry>(() => ({
    register(id, commit) {
      inputs.current.set(id, commit);
      return () => {
        inputs.current.delete(id);
      };
    },
    async flush() {
      let valid = true;
      for (const commit of inputs.current.values())
        if (!(await commit())) valid = false;
      return valid;
    },
  }));
  return <Context.Provider value={registry}>{children}</Context.Provider>;
}
export function useWorkoutInputs() {
  const context = useContext(Context);
  if (!context) throw new Error("Workout inputs require WorkoutInputs.");
  return context;
}
