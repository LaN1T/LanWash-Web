import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import ErrorPage from './ErrorPage'

type Props = { children: ReactNode }
type State = { failed: boolean }

export default class AppErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('LanWash render error', error, info.componentStack)
  }

  render() {
    if (this.state.failed) return <ErrorPage kind="server" onRetry={() => window.location.reload()} />
    return this.props.children
  }
}
