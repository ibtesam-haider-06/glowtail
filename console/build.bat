@echo off
rem Builds glowtail.exe with g++ (MinGW) or with Visual Studio's cl.
cd /d "%~dp0"
set SOURCES=main.cpp game.cpp glowworm.cpp firefly.cpp

where g++ >nul 2>nul
if %errorlevel%==0 (
    g++ -std=c++17 -O2 -static %SOURCES% -o glowtail.exe
    goto done
)

where cl >nul 2>nul
if %errorlevel%==0 (
    cl /nologo /std:c++17 /EHsc /O2 %SOURCES% /Fe:glowtail.exe
    del *.obj >nul 2>nul
    goto done
)

echo No C++ compiler found.
echo Install MinGW-w64 (g++) or Visual Studio with "Desktop development with C++",
echo or open these files in Code::Blocks or Dev-C++ and press Build.
pause
exit /b 1

:done
if exist glowtail.exe (
    echo Built glowtail.exe. Starting the game...
    glowtail.exe
) else (
    echo Build failed. Read the messages above.
    pause
)
