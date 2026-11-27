# AIOStreams Mili - build propriu al aplicatiei Android

- Ramura `mili` din `mili129/AIOStreams`; `upstream` = Viren070/AIOStreams.
- Imaginea de build: `docker build -t aio-android-build:1 mili-build` (Node 24, Rust + cargo-ndk; pe ProDesk nu exista compilator C).
- Build: `mili-build/build.sh` (asteapta SDK/NDK/JDK in ~/android-build si cheia in ~/android-build/aiostreams/keystore, NU in git).
- APK: ~/android-build/aiostreams/out/aiostreams-mili-armeabi-v7a.apk (Mi Box S 3rd gen = 32-bit).
- Se instaleaza langa aplicatia oficiala (`io.github.viren070.aiostreams.mili`).
