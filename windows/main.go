// Command Combfall shows the built game page in a WebView2 window.
package main

import (
	"context"
	"embed"
	"log"
	"os"
	"path/filepath"
	"sync/atomic"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

//go:embed web/index.html
var page embed.FS

//go:embed host.js
var hostScript string

const (
	title = "Combfall"
	// Names the mutex that keeps one copy running; changing it lets old and new run side by side.
	instanceID = "combfall-8c1f4a52-6d0e-4b7a-9a53-2f7e1c0b9d44"
)

func main() {
	allowFocusHandover()

	var running atomic.Value
	size := fitToScreen()

	err := wails.Run(&options.App{
		Title:            title,
		Width:            size.width,
		Height:           size.height,
		MinWidth:         size.minWidth,
		MinHeight:        size.minHeight,
		BackgroundColour: options.NewRGB(0x1d, 0x4b, 0x47),
		AssetServer:      &assetserver.Options{Assets: page},
		OnStartup:        func(ctx context.Context) { running.Store(ctx) },
		// The page knows nothing about Windows, so the host adds what it needs after loading.
		OnDomReady: func(ctx context.Context) { runtime.WindowExecJS(ctx, hostScript) },
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId: instanceID,
			OnSecondInstanceLaunch: func(options.SecondInstanceData) {
				if ctx, ok := running.Load().(context.Context); ok {
					runtime.WindowShow(ctx)
				}
			},
		},
		Windows: &windows.Options{
			WebviewUserDataPath:  userDataPath(),
			IsZoomControlEnabled: false,
			DisablePinchZoom:     true,
			Theme:                windows.Dark,
			CustomTheme:          titleBarTheme(),
			Messages:             messages(),
		},
	})
	if err != nil {
		log.Fatal(err)
	}
}

// userDataPath is where WebView2 keeps the best score. It must not depend on the
// name of the exe, or a renamed download would start from zero.
func userDataPath() string {
	local, err := os.UserCacheDir()
	if err != nil {
		return ""
	}
	return filepath.Join(local, title)
}

func titleBarTheme() *windows.ThemeSettings {
	table := windows.RGB(0x1d, 0x4b, 0x47)
	cream := windows.RGB(0xfd, 0xf1, 0xd3)
	mist := windows.RGB(0xbc, 0xd3, 0xc6)
	return &windows.ThemeSettings{
		DarkModeTitleBar:          table,
		DarkModeTitleBarInactive:  table,
		DarkModeTitleText:         cream,
		DarkModeTitleTextInactive: mist,
		DarkModeBorder:            table,
		DarkModeBorderInactive:    table,
	}
}

func messages() *windows.Messages {
	text := windows.DefaultMessages()
	text.MissingRequirements = title
	text.InstallationRequired = "Combfall needs Microsoft Edge WebView2, which is not on this computer yet.\n\n" +
		"Press OK to download and install it from Microsoft. This happens once, needs the internet " +
		"and can take a few minutes with nothing on screen."
	text.UpdateRequired = "Combfall needs a newer version of Microsoft Edge WebView2.\n\n" +
		"Press OK to download and install it from Microsoft. This happens once, needs the internet " +
		"and can take a few minutes with nothing on screen."
	text.Webview2NotInstalled = "Combfall cannot start without Microsoft Edge WebView2."
	text.FailedToInstall = "WebView2 could not be installed. Check your internet connection and start Combfall again."
	return text
}
