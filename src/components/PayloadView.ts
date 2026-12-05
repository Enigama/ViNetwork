import { NetworkRequest } from '../types';
import { StateManager } from '../core/StateManager';
import { JsonViewer } from './JsonViewer';
import { parseRequestPayload, hasPayloadContent, PayloadParam, PayloadSections } from '../utils/payload';

export interface PayloadItem {
  section: 'query' | 'form';
  key: string;
  value: string;
  index: number;
}

export class PayloadView {
  private container: HTMLElement;
  private stateManager: StateManager;
  private items: PayloadItem[] = [];
  private sections: PayloadSections | null = null;
  private selectedIndex: number = 0;
  private collapsedSections: Set<string> = new Set();
  private lastRequestId: string = '';
  private lastSelectedIndex: number = -1;
  private jsonViewer: JsonViewer | null = null;

  constructor(container: HTMLElement, stateManager: StateManager) {
    this.container = container;
    this.stateManager = stateManager;

    this.stateManager.subscribe(this.render.bind(this));
    this.render(this.stateManager.getState());
  }

  // Whether the given request has anything to show on the Payload tab.
  public static hasContent(request: NetworkRequest): boolean {
    return hasPayloadContent(parseRequestPayload(request));
  }

  private buildItems(sections: PayloadSections): PayloadItem[] {
    const items: PayloadItem[] = [];
    let index = 0;

    if (!this.collapsedSections.has('query')) {
      sections.queryParams.forEach(({ key, value }) => {
        items.push({ section: 'query', key, value, index: index++ });
      });
    }

    if (sections.formData && !this.collapsedSections.has('form')) {
      sections.formData.forEach(({ key, value }) => {
        items.push({ section: 'form', key, value, index: index++ });
      });
    }

    return items;
  }

  private render(state: any): void {
    if (state.previewTab !== 'payload') {
      return;
    }

    const requests = this.stateManager.getFilteredRequests();
    const selectedRequest = requests[state.selectedIndex];

    if (!selectedRequest) {
      this.renderEmpty();
      this.lastRequestId = '';
      return;
    }

    const requestChanged = this.lastRequestId !== selectedRequest.id;
    const selectionChanged = this.lastSelectedIndex !== state.payloadSelectedIndex;

    if (!requestChanged && !selectionChanged) {
      return;
    }

    if (state.payloadSelectedIndex !== undefined) {
      this.selectedIndex = state.payloadSelectedIndex;
    }

    if (requestChanged) {
      this.sections = parseRequestPayload(selectedRequest);
      this.items = this.buildItems(this.sections);

      if (this.selectedIndex >= this.items.length && this.items.length > 0) {
        this.selectedIndex = this.items.length - 1;
        this.stateManager.setState({ payloadSelectedIndex: this.selectedIndex });
      }

      this.renderSections(this.sections);
      this.lastRequestId = selectedRequest.id;
    } else if (selectionChanged) {
      this.updateSelection();
    }

    this.lastSelectedIndex = state.payloadSelectedIndex;
  }

  private updateSelection(): void {
    const items = this.container.querySelectorAll('.header-item');
    items.forEach((item, index) => {
      if (index === this.selectedIndex) {
        item.classList.add('selected');
      } else {
        item.classList.remove('selected');
      }
    });

    this.scrollToSelected();
  }

  private renderSections(sections: PayloadSections): void {
    const fragment = document.createDocumentFragment();

    if (sections.queryParams.length > 0) {
      fragment.appendChild(
        this.createKeyValueSection('query', 'Query String Parameters', sections.queryParams)
      );
    }

    if (sections.formData && sections.formData.length > 0) {
      fragment.appendChild(this.createKeyValueSection('form', 'Form Data', sections.formData));
    }

    if (sections.jsonPayload !== null) {
      fragment.appendChild(this.createJsonPayloadSection(sections.jsonPayload));
    } else if (sections.rawPayload !== null) {
      fragment.appendChild(this.createRawPayloadSection(sections.rawPayload));
    }

    this.container.innerHTML = '';
    this.jsonViewer = null;
    this.container.appendChild(fragment);

    if (sections.jsonPayload !== null) {
      const jsonContainer = this.container.querySelector('#payload-json-viewer') as HTMLElement;
      if (jsonContainer) {
        this.jsonViewer = new JsonViewer(jsonContainer, this.stateManager);
        (window as unknown as { payloadJsonViewer?: JsonViewer }).payloadJsonViewer = this.jsonViewer;
        this.stateManager.setState({ jsonSelectedIndex: 0 });
        this.jsonViewer.render(sections.jsonPayload);
      }
    }

    this.scrollToSelected();
  }

  private createKeyValueSection(
    section: 'query' | 'form',
    title: string,
    params: PayloadParam[]
  ): HTMLElement {
    const isCollapsed = this.collapsedSections.has(section);
    const icon = isCollapsed ? '▶' : '▼';

    const sectionDiv = document.createElement('div');
    sectionDiv.className = 'headers-section';

    const titleElement = document.createElement('h3');
    titleElement.className = 'headers-section-title';
    titleElement.dataset.section = section;
    titleElement.innerHTML = `
      <span class="collapse-icon">${icon}</span> ${title} (${params.length})
    `;

    titleElement.addEventListener('click', () => {
      this.toggleSection(section);
    });

    sectionDiv.appendChild(titleElement);

    const listDiv = document.createElement('div');
    listDiv.className = `headers-list ${isCollapsed ? 'collapsed' : ''}`;

    if (!isCollapsed) {
      params.forEach(({ key, value }) => {
        const globalIndex = this.getGlobalIndex(section, key);
        const isSelected = globalIndex === this.selectedIndex;

        const itemDiv = document.createElement('div');
        itemDiv.className = `header-item ${isSelected ? 'selected' : ''}`;
        itemDiv.dataset.index = globalIndex.toString();

        const keySpan = document.createElement('span');
        keySpan.className = 'header-key';
        keySpan.textContent = key + ':';

        const valueSpan = document.createElement('span');
        valueSpan.className = 'header-value';
        valueSpan.textContent = value;

        itemDiv.appendChild(keySpan);
        itemDiv.appendChild(valueSpan);

        itemDiv.addEventListener('click', () => {
          this.selectedIndex = globalIndex;
          this.stateManager.setState({ payloadSelectedIndex: globalIndex });
        });

        listDiv.appendChild(itemDiv);
      });
    }

    sectionDiv.appendChild(listDiv);
    return sectionDiv;
  }

  private createJsonPayloadSection(_jsonPayload: unknown): HTMLElement {
    const sectionDiv = document.createElement('div');
    sectionDiv.className = 'headers-section';

    const titleElement = document.createElement('h3');
    titleElement.className = 'headers-section-title';
    titleElement.textContent = 'Request Payload';
    sectionDiv.appendChild(titleElement);

    const jsonContainer = document.createElement('div');
    jsonContainer.id = 'payload-json-viewer';
    sectionDiv.appendChild(jsonContainer);

    return sectionDiv;
  }

  private createRawPayloadSection(rawPayload: string): HTMLElement {
    const sectionDiv = document.createElement('div');
    sectionDiv.className = 'headers-section';

    const titleElement = document.createElement('h3');
    titleElement.className = 'headers-section-title';
    titleElement.textContent = 'Request Payload';
    sectionDiv.appendChild(titleElement);

    const pre = document.createElement('pre');
    pre.textContent = rawPayload;
    sectionDiv.appendChild(pre);

    return sectionDiv;
  }

  private getGlobalIndex(section: 'query' | 'form', key: string): number {
    return this.items.findIndex((item) => item.section === section && item.key === key);
  }

  private renderEmpty(): void {
    this.container.innerHTML = '<p>No request selected</p>';
  }

  private scrollToSelected(): void {
    requestAnimationFrame(() => {
      const selectedItem = this.container.querySelector('.header-item.selected');
      if (selectedItem) {
        selectedItem.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
  }

  // Whether the currently rendered request has a JSON payload tree to navigate,
  // as opposed to flat query/form rows (or nothing navigable at all).
  public hasJsonPayload(): boolean {
    return this.sections !== null && this.sections.jsonPayload !== null;
  }

  // Public methods for keyboard navigation (flat query/form rows only —
  // see hasJsonPayload(), which KeyboardHandler checks to decide whether
  // to delegate here or to the embedded JsonViewer instead).
  public moveSelection(delta: number): void {
    if (this.items.length === 0) return;

    this.selectedIndex = Math.max(0, Math.min(this.items.length - 1, this.selectedIndex + delta));
    this.stateManager.setState({ payloadSelectedIndex: this.selectedIndex });
  }

  public navigateTo(position: 'first' | 'last'): void {
    if (this.items.length === 0) return;

    this.selectedIndex = position === 'first' ? 0 : this.items.length - 1;
    this.stateManager.setState({ payloadSelectedIndex: this.selectedIndex });
  }

  public toggleSection(section: 'query' | 'form'): void {
    if (this.collapsedSections.has(section)) {
      this.collapsedSections.delete(section);
    } else {
      this.collapsedSections.add(section);
    }

    this.render(this.stateManager.getState());
  }

  public collapseCurrentSection(): void {
    if (this.items.length === 0) return;

    const current = this.items[this.selectedIndex];
    if (current && !this.collapsedSections.has(current.section)) {
      this.toggleSection(current.section);
    }
  }

  public expandCurrentSection(): void {
    if (this.items.length === 0) return;

    const current = this.items[this.selectedIndex];
    if (current && this.collapsedSections.has(current.section)) {
      this.toggleSection(current.section);
    }
  }

  public getSelectedItem(): PayloadItem | null {
    return this.items[this.selectedIndex] || null;
  }

  public copySelectedItem(): void {
    const item = this.getSelectedItem();
    if (!item) return;

    const text = `${item.key}: ${item.value}`;
    navigator.clipboard.writeText(text).catch((err) => {
      console.error('Failed to copy payload item:', err);
    });
  }

  public copySelectedItemKey(): void {
    const item = this.getSelectedItem();
    if (item) {
      navigator.clipboard.writeText(item.key).catch((err) => {
        console.error('Failed to copy payload item key:', err);
      });
    }
  }

  public copySelectedItemValue(): void {
    const item = this.getSelectedItem();
    if (item) {
      navigator.clipboard.writeText(item.value).catch((err) => {
        console.error('Failed to copy payload item value:', err);
      });
    }
  }
}
