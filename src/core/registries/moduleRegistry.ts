import type { SchedulableItem } from '../fsrs/types';

export interface ISchedulableModule<TPayload = Record<string, unknown>> {
  type: string;
  titleKey: string;
  descriptionKey: string;
  defaultPayload: () => TPayload;
  validatePayload: (raw: unknown) => TPayload;
  getDisplayTitle: (item: SchedulableItem<TPayload>) => string;
  getSearchableText: (item: SchedulableItem<TPayload>) => string;
}

class ModuleRegistry {
  private readonly modules = new Map<string, ISchedulableModule<unknown>>();

  register<TPayload>(mod: ISchedulableModule<TPayload>): void {
    this.modules.set(mod.type, mod as ISchedulableModule<unknown>);
  }

  get<TPayload = Record<string, unknown>>(type: string): ISchedulableModule<TPayload> | undefined {
    return this.modules.get(type) as ISchedulableModule<TPayload> | undefined;
  }

  has(type: string): boolean {
    return this.modules.has(type);
  }

  getAll(): ISchedulableModule<unknown>[] {
    return Array.from(this.modules.values());
  }
}

export const moduleRegistry = new ModuleRegistry();
