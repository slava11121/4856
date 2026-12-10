import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { failed: boolean; attempt: number };

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, attempt: 0 };

  static getDerivedStateFromError(): Pick<State, 'failed'> {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Ошибка доски:', error, info.componentStack);
  }

  render() {
    if (this.state.failed) {
      return (
        <section className="error-state">
          <div className="error-symbol">!</div>
          <h1>Не удалось открыть доску</h1>
          <p>Что-то пошло не так во время отображения.</p>
          <button className="primary-btn" onClick={() => this.setState(s => ({ failed: false, attempt: s.attempt + 1 }))}>
            Попробовать снова
          </button>
        </section>
      );
    }
    return <div key={this.state.attempt}>{this.props.children}</div>;
  }
}
