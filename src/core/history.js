/**
 * Multi-step Undo / Redo command stack with atomic batch transactions.
 * Dragging across multiple tiles in a single mouse stroke collapses cleanly
 * into one Undo/Redo step while keeping zero Three.js Mesh leaks.
 */
export class HistoryStack {
  constructor(state, { maxSteps = 100 } = {}) {
    this.state = state;
    this.maxSteps = maxSteps;
    this._undoStack = [];
    this._redoStack = [];
    this._activeBatch = null;
  }

  get canUndo() {
    return this._undoStack.length > 0;
  }

  get canRedo() {
    return this._redoStack.length > 0;
  }

  get undoCount() {
    return this._undoStack.length;
  }

  get redoCount() {
    return this._redoStack.length;
  }

  /**
   * Execute a command immediately and push it onto the undo stack.
   * Command shape: { label, do(), undo(), dispose?() }
   */
  execute(command) {
    if (!command || typeof command.do !== 'function' || typeof command.undo !== 'function') {
      return false;
    }
    command.do();
    return this.push(command);
  }

  /**
   * Push an already-applied command onto the undo stack.
   */
  push(command) {
    if (!command) return false;
    this._undoStack.push(command);
    if (this._undoStack.length > this.maxSteps) {
      const dropped = this._undoStack.shift();
      if (dropped && typeof dropped.dispose === 'function') {
        dropped.dispose();
      }
    }
    // Clear redo branch whenever a new action commits
    this._disposeList(this._redoStack);
    this._redoStack.length = 0;
    this._emitChange(command.label || '操作');
    return true;
  }

  /**
   * Start collecting sub-commands (e.g., drag-painting tiles) into one atomic step.
   */
  beginBatch(label = '連續編輯') {
    if (this._activeBatch) {
      this.commitBatch();
    }
    this._activeBatch = {
      label,
      items: [],
    };
  }

  /**
   * Append an already-applied sub-command to the open batch.
   */
  recordInBatch(command) {
    if (!this._activeBatch) {
      this.push(command);
      return;
    }
    this._activeBatch.items.push(command);
  }

  /**
   * Close and commit the active batch as a single Undo/Redo entry.
   * Empty batches are discarded silently.
   */
  commitBatch() {
    if (!this._activeBatch) return false;
    const { label, items } = this._activeBatch;
    this._activeBatch = null;
    if (items.length === 0) return false;

    const compound = {
      label: items.length > 1 ? `${label}（${items.length} 格）` : label,
      do() {
        for (let i = 0; i < items.length; i++) {
          items[i].do();
        }
      },
      undo() {
        for (let i = items.length - 1; i >= 0; i--) {
          items[i].undo();
        }
      },
      dispose() {
        for (let i = 0; i < items.length; i++) {
          if (typeof items[i].dispose === 'function') items[i].dispose();
        }
      },
    };
    return this.push(compound);
  }

  cancelBatch() {
    if (!this._activeBatch) return;
    const { items } = this._activeBatch;
    this._activeBatch = null;
    this._disposeList(items);
  }

  undo() {
    if (this._activeBatch) {
      this.commitBatch();
    }
    if (this._undoStack.length === 0) return false;
    const cmd = this._undoStack.pop();
    cmd.undo();
    this._redoStack.push(cmd);
    this._emitChange(`復原：${cmd.label || '操作'}`);
    return true;
  }

  redo() {
    if (this._activeBatch) {
      this.commitBatch();
    }
    if (this._redoStack.length === 0) return false;
    const cmd = this._redoStack.pop();
    cmd.do();
    this._undoStack.push(cmd);
    this._emitChange(`重做：${cmd.label || '操作'}`);
    return true;
  }

  clear() {
    this.cancelBatch();
    this._disposeList(this._undoStack);
    this._disposeList(this._redoStack);
    this._undoStack.length = 0;
    this._redoStack.length = 0;
    this._emitChange('清除紀錄');
  }

  getSummary() {
    return {
      canUndo: this.canUndo,
      canRedo: this.canRedo,
      undoCount: this.undoCount,
      redoCount: this.redoCount,
      lastUndoLabel: this._undoStack.length ? this._undoStack[this._undoStack.length - 1].label : '',
      lastRedoLabel: this._redoStack.length ? this._redoStack[this._redoStack.length - 1].label : '',
    };
  }

  _emitChange(lastAction) {
    if (this.state && this.state.events) {
      this.state.events.emit('history:changed', {
        ...this.getSummary(),
        lastAction,
      });
    }
  }

  _disposeList(list) {
    for (let i = 0; i < list.length; i++) {
      if (list[i] && typeof list[i].dispose === 'function') {
        list[i].dispose();
      }
    }
  }

  dispose() {
    this.cancelBatch();
    this._disposeList(this._undoStack);
    this._disposeList(this._redoStack);
    this._undoStack.length = 0;
    this._redoStack.length = 0;
  }
}
