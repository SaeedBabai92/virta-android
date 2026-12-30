import java.io.File;
import javax.imageio.ImageIO;
import javax.imageio.ImageTypeSpecifier;
import javax.imageio.IIOImage;
import javax.imageio.metadata.IIOMetadataNode;

// Run in source-file mode with the same JDK as the Android build.
class TourGif {
    public static void main(String[] frames) throws Exception {
        File file = new File("tour.gif");
        var writer = ImageIO.getImageWritersByFormatName("gif").next();
        try (var stream = ImageIO.createImageOutputStream(file)) {
            writer.setOutput(stream);
            writer.prepareWriteSequence(null);
            var params = writer.getDefaultWriteParam();
            for (int i = 0; i < frames.length; ++i) {
                var image = ImageIO.read(new File(frames[i]));
                var type = ImageTypeSpecifier.createFromRenderedImage(image);
                var metadata = writer.getDefaultImageMetadata(type, params);
                String format = metadata.getNativeMetadataFormatName();
                var root = (IIOMetadataNode) metadata.getAsTree(format);
                var control = (IIOMetadataNode) root.getElementsByTagName("GraphicControlExtension").item(0);
                control.setAttribute("delayTime", "400");
                control.setAttribute("transparentColorFlag", "FALSE");
                if (i == 0) {
                    var extensions = new IIOMetadataNode("ApplicationExtensions");
                    var loop = new IIOMetadataNode("ApplicationExtension");
                    loop.setAttribute("applicationID", "NETSCAPE");
                    loop.setAttribute("authenticationCode", "2.0");
                    loop.setUserObject(new byte[]{1, 0, 0});
                    extensions.appendChild(loop);
                    root.appendChild(extensions);
                }
                metadata.setFromTree(format, root);
                writer.writeToSequence(new IIOImage(image, null, metadata), params);
            }
            writer.endWriteSequence();
        } finally {
            writer.dispose();
        }
        try (var stream = ImageIO.createImageInputStream(file)) {
            var reader = ImageIO.getImageReaders(stream).next();
            try {
                reader.setInput(stream);
                if (reader.getNumImages(true) != frames.length) throw new IllegalStateException("Frame count");
                for (int i = 0; i < frames.length; ++i) {
                    var image = reader.read(i);
                    if (image.getWidth() != 984 || image.getHeight() != 660) throw new IllegalStateException("Frame size");
                }
            } finally {
                reader.dispose();
            }
        }
    }
}
