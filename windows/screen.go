package main

import (
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	user32                   = windows.NewLazySystemDLL("user32.dll")
	systemParametersInfo     = user32.NewProc("SystemParametersInfoW")
	getDpiForSystem          = user32.NewProc("GetDpiForSystem")
	allowSetForegroundWindow = user32.NewProc("AllowSetForegroundWindow")
)

const (
	spiGetWorkArea = 0x0030
	asfwAny        = ^uint32(0)
	baseDPI        = 96
)

type windowSize struct {
	width, height, minWidth, minHeight int
}

// fitToScreen shrinks the window, and its minimum, on screens too low or narrow for it.
func fitToScreen() windowSize {
	size := windowSize{width: 480, height: 900, minWidth: 360, minHeight: 560}

	var area windows.Rect
	ok, _, _ := systemParametersInfo.Call(spiGetWorkArea, 0, uintptr(unsafe.Pointer(&area)), 0)
	if ok == 0 {
		return size
	}
	// Wails takes sizes at 96 DPI and scales them; the work area is in real pixels.
	dpi := uintptr(baseDPI)
	if getDpiForSystem.Find() == nil {
		dpi, _, _ = getDpiForSystem.Call()
	}
	usableWidth := int(area.Right-area.Left) * baseDPI / int(dpi)
	usableHeight := int(area.Bottom-area.Top) * baseDPI / int(dpi)

	size.width = min(size.width, usableWidth)
	size.height = min(size.height, usableHeight)
	size.minWidth = min(size.minWidth, usableWidth)
	size.minHeight = min(size.minHeight, usableHeight)
	return size
}

// allowFocusHandover lets the copy that is already running come to the front:
// Windows only permits that when the newly started process hands its right over.
func allowFocusHandover() {
	// The result is ignored: without the right the taskbar button flashes instead.
	_, _, _ = allowSetForegroundWindow.Call(uintptr(asfwAny))
}
