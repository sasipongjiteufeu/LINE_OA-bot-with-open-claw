function ToastChip({ message }) {
  if (!message) {
    return null
  }

  return <div className="toast-chip">{message}</div>
}

export default ToastChip