# Mediu de build pentru aplicatia Android AIOStreams (fork mili129/AIOStreams).
# Node 24 complet (are gcc/make/python pentru modulele native), Rust + cargo-ndk.
# SDK-ul Android, NDK-ul si JDK-ul vin montate din ~/android-build.
FROM node:24.18.1
RUN corepack enable
ENV RUSTUP_HOME=/opt/rustup CARGO_HOME=/opt/cargo PATH=/opt/cargo/bin:$PATH
RUN curl -sSf https://sh.rustup.rs | sh -s -- -y --no-modify-path --profile minimal \
      -t armv7-linux-androideabi -t aarch64-linux-android -t x86_64-linux-android \
 && cargo install --locked cargo-ndk \
 && chmod -R a+rwX /opt/cargo /opt/rustup
