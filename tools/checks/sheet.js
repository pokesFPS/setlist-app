// A sheet that is closed in the same moment it opens goes away. The movement that was still to begin brought it back for good.
await enter(); press('Options for this playlist'); press('Close'); await until(() => !$('.sheet'), 'a sheet closed at once goes away', 2500); ok(true, 'a sheet closed at once goes away'); return said.join('\n');
