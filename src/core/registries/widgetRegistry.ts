import type { ComponentType } from 'react';

export interface DashboardWidgetProps {
  selectedSubject: string | 'ALL';
}

export interface IDashboardWidget {
  id: string;
  titleKey: string;
  defaultSpan: 'half' | 'full';
  component: ComponentType<DashboardWidgetProps>;
}

class WidgetRegistry {
  private readonly widgets = new Map<string, IDashboardWidget>();

  register(widget: IDashboardWidget): void {
    this.widgets.set(widget.id, widget);
  }

  get(id: string): IDashboardWidget | undefined {
    return this.widgets.get(id);
  }

  getAll(): IDashboardWidget[] {
    return Array.from(this.widgets.values());
  }

  getOrdered(layoutIds: string[]): IDashboardWidget[] {
    const resolved: IDashboardWidget[] = [];
    const seen = new Set<string>();

    for (const id of layoutIds) {
      const widget = this.widgets.get(id);
      if (widget && !seen.has(id)) {
        resolved.push(widget);
        seen.add(id);
      }
    }

    // Ensure newly registered widgets still appear if not yet in saved layout
    for (const widget of this.widgets.values()) {
      if (!seen.has(widget.id)) {
        resolved.push(widget);
      }
    }

    return resolved;
  }
}

export const widgetRegistry = new WidgetRegistry();
